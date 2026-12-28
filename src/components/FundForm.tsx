"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { saveFundAction } from "@/app/(app)/budget/fundActions";
import { DatePickerSheet, PickerRow, iconNames, type IconName, type Series } from "@/components/ds";
import { useI18n } from "@/i18n/client";
import { flagFor, monthlyToTarget, type IsoDate, type YearMonth } from "@/lib/calc";
import type { FundView } from "@/lib/data/funds";
import { isIsoDate } from "@/lib/validation/expense";
import { parseColour, suggestIcon } from "./categoryIcon";
import { useMarkSaved } from "./FreshAfterSave";
import { AmountSheet, LookForm } from "./LookForm";

/**
 * F4 New fund / Edit fund, the same shape as New category: the icon follows the name until one is picked,
 * the name, a colour, then Target and By in one card (both optional), and about how much a month gets you
 * there in a tip.
 */
export function FundForm({ fund, suggestedColour, today }: { fund: FundView | null; suggestedColour: string; today: IsoDate }) {
  const { fmt, m } = useI18n();
  const sv = m.saving;
  const router = useRouter();
  const markSaved = useMarkSaved();
  const [name, setName] = useState(fund?.name ?? "");
  const [picked, setPicked] = useState<IconName | null>(iconNames.find((n) => n === fund?.icon) ?? null);
  const [colour, setColour] = useState<Series>(parseColour(fund?.colour) ?? parseColour(suggestedColour) ?? 1);
  const [target, setTarget] = useState(fund?.targetPence ? fmt.moneyTrim(fund.targetPence) : "");
  const [by, setBy] = useState<string>(fund?.targetDate ?? "");
  const [sheet, setSheet] = useState<"target" | "by" | null>(null);
  const [error, setError] = useState<{ field?: string; message: string } | null>(null);
  const [pending, startPending] = useTransition();
  // A fund named after a place is saving for a trip: the plane (F4's Taiwan).
  const icon: IconName | null = picked ?? suggestIcon(name) ?? (flagFor(name) ? "plane" : name.trim() ? "savings" : null);
  const targetPence = target.trim() === "" ? null : fmt.parseOptional(target);
  const monthly = isIsoDate(by) ? monthlyToTarget(targetPence, fund?.balancePence ?? 0, today, by) : null;
  const backHref = fund ? `/budget/funds/${fund.id}` : "/budget?tab=saving";

  function save() {
    startPending(async () => {
      const result = await saveFundAction(fund?.id ?? null, { name, targetPence: targetPence ?? 0, targetDate: by, icon, colour: String(colour) });
      if (result.error) return setError({ field: result.field, message: result.error });
      markSaved();
      router.push(backHref);
    });
  }

  return (
    <>
      <LookForm
        title={fund ? sv.editFund : sv.newFund}
        backHref={backHref}
        name={name}
        onName={setName}
        placeholder={sv.fundPlaceholder}
        icon={icon}
        onIcon={setPicked}
        colour={colour}
        onColour={setColour}
        nameError={error && (error.field === "name" || !error.field) ? error.message : null}
        rows={
          <>
            <PickerRow look="grouped" strong label={sv.targetLabel} value={targetPence ? fmt.moneyTrim(targetPence) : sv.optional} onOpen={() => setSheet("target")} />
            <PickerRow look="grouped" strong label={sv.byLabel} value={isIsoDate(by) ? fmt.monthYear(by.slice(0, 7) as YearMonth) : sv.optional} onOpen={() => setSheet("by")} />
          </>
        }
        plan={monthly !== null && isIsoDate(by) ? sv.planNew(fmt.moneyTrim(monthly), fmt.monthYear(by.slice(0, 7) as YearMonth)) : null}
        error={error && error.field && error.field !== "name" ? error.message : null}
        submitLabel={pending ? m.common.saving : fund ? m.category.saveChanges : sv.addFund}
        submitDisabled={pending || !name.trim()}
        onSubmit={save}
      />
      {sheet === "target" ? (
        <AmountSheet
          title={sv.targetLabel}
          value={target}
          onClose={() => setSheet(null)}
          onDone={(text) => {
            setTarget(text);
            setSheet(null);
          }}
        />
      ) : null}
      <DatePickerSheet
        title={sv.byLabel}
        open={sheet === "by"}
        onClose={() => setSheet(null)}
        today={today}
        min={today}
        value={isIsoDate(by) ? by : today}
        onChange={setBy}
      />
    </>
  );
}
