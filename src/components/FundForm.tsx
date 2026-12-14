"use client";

import { useI18n } from "@/i18n/client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { saveFundAction } from "@/app/(app)/budget/fundActions";
import { AmountInput, Button, iconNames, TextField, type IconName, type Series } from "@/components/ui";
import { monthlyToTarget, type IsoDate, type YearMonth } from "@/lib/calc";
import type { FundView } from "@/lib/data/funds";
import { MAX_NAME_LENGTH } from "@/lib/validation/common";
import { isIsoDate } from "@/lib/validation/expense";
import { parseColour, suggestIcon } from "./categoryIcon";
import { ColourSwatches, IconPreviewPicker } from "./LookPickers";

/**
 * Add / Edit fund (board 13e), the same shape as Add category: a round icon that follows the
 * name until one is picked, the name, a colour, an optional target and date, and about how
 * much a month gets you there.
 */
export function FundForm({ fund, suggestedColour, today }: { fund: FundView | null; suggestedColour: string; today: IsoDate }) {
  const { fmt, m } = useI18n();
  const sv = m.saving;
  const router = useRouter();
  const [name, setName] = useState(fund?.name ?? "");
  const [picked, setPicked] = useState<IconName | null>(iconNames.find((n) => n === fund?.icon) ?? null);
  const [colour, setColour] = useState<Series>(parseColour(fund?.colour) ?? parseColour(suggestedColour) ?? 1);
  const [target, setTarget] = useState(fund?.targetPence ? fmt.inputText(fund.targetPence) : "");
  const [by, setBy] = useState<string>(fund?.targetDate ?? "");
  const [error, setError] = useState<{ field?: string; message: string } | null>(null);
  const [pending, startPending] = useTransition();
  const icon: IconName | null = picked ?? suggestIcon(name) ?? (name.trim() ? "savings" : null);
  const targetPence = fmt.parseOptional(target);
  const monthly = isIsoDate(by) ? monthlyToTarget(targetPence, fund?.balancePence ?? 0, today, by) : null;

  function save() {
    startPending(async () => {
      const result = await saveFundAction(fund?.id ?? null, { name, targetPence: targetPence ?? 0, targetDate: by, icon, colour: String(colour) });
      if (result.error) return setError({ field: result.field, message: result.error });
      router.push(fund ? `/budget/funds/${fund.id}` : "/budget?tab=saving");
    });
  }

  return (
    <form
      className="flex flex-1 flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <IconPreviewPicker
        icon={icon}
        colour={colour}
        onPick={setPicked}
        hint={sv.iconHint}
        changeLabel={m.category.changeIcon}
        chooseLabel={sv.chooseIcon}
        testId="fund-preview"
      />
      <TextField
        label={sv.name}
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={MAX_NAME_LENGTH}
        autoComplete="off"
        placeholder={sv.fundPlaceholder}
        required
        error={error && (error.field === "name" || !error.field) ? error.message : null}
      />
      <ColourSwatches value={colour} onChange={setColour} label={sv.colour} />
      <AmountInput label={sv.targetLabel} value={target} onChange={setTarget} allowZero error={error?.field === "target" ? error.message : null} />
      <TextField
        label={sv.byLabel}
        type="date"
        value={by}
        min={today}
        onChange={(e) => setBy(e.target.value)}
        error={error?.field === "targetDate" ? error.message : null}
      />
      {monthly !== null && isIsoDate(by) ? (
        <p className="text-body text-text">{sv.planNew(fmt.moneyTrim(monthly), fmt.monthYear(by.slice(0, 7) as YearMonth))}</p>
      ) : null}
      <div className="mt-auto pt-4">
        <Button type="submit" variant="primary" size="lg" fullWidth disabled={pending || !name.trim()}>
          {pending ? m.common.saving : fund ? m.category.saveChanges : sv.addFund}
        </Button>
      </div>
    </form>
  );
}
