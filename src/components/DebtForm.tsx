"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { saveDebtAction } from "@/app/(app)/budget/debtActions";
import { DatePickerSheet, ListPickerSheet, PickerRow, iconNames, type IconName, type Series } from "@/components/ds";
import { useI18n } from "@/i18n/client";
import { payoffMonth, type IsoDate } from "@/lib/calc";
import type { DebtView } from "@/lib/data/debts";
import { isIsoDate } from "@/lib/validation/expense";
import { parseColour, suggestIcon } from "./categoryIcon";
import { useMarkSaved } from "./FreshAfterSave";
import { AmountSheet, LookForm } from "./LookForm";

type Sheet = "owed" | "monthly" | "payBy" | "rule";

/**
 * G5 New debt / Edit debt, the same shape as New fund: the icon from the name, the name, a colour, then
 * one card: Left to pay now (new debts only: Adjust balance changes it later), Monthly payment, Pay off by
 * and Recurring payment; when it's paid off at that rate in a tip.
 */
export function DebtForm({
  debt,
  suggestedColour,
  today,
  rules,
}: {
  debt: DebtView | null;
  suggestedColour: string;
  today: IsoDate;
  /** Recurring payments it can be linked to: not linked to another debt. */
  rules: { id: string; name: string }[];
}) {
  const { fmt, m } = useI18n();
  const d = m.debts;
  const router = useRouter();
  const markSaved = useMarkSaved();
  const [name, setName] = useState(debt?.name ?? "");
  const [picked, setPicked] = useState<IconName | null>(iconNames.find((n) => n === debt?.icon) ?? null);
  const [colour, setColour] = useState<Series>(parseColour(debt?.colour) ?? parseColour(suggestedColour) ?? 1);
  const [owed, setOwed] = useState("");
  const [monthly, setMonthly] = useState(debt?.monthlyPence ? fmt.money(debt.monthlyPence) : "");
  const [payBy, setPayBy] = useState<string>(debt?.payBy ?? "");
  const initialRule = debt?.ruleIds[0] ?? null;
  const [ruleId, setRuleId] = useState<string | null>(initialRule);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [error, setError] = useState<{ field?: string; message: string } | null>(null);
  const [pending, startPending] = useTransition();
  const icon: IconName | null = picked ?? suggestIcon(name) ?? (name.trim() ? "hand-coins" : null);
  const owedPence = debt ? debt.owedPence : owed.trim() === "" ? null : fmt.parseOptional(owed);
  const monthlyPence = monthly.trim() === "" ? null : fmt.parseOptional(monthly);
  const leftPence = debt ? debt.leftPence : (owedPence ?? 0);
  const month = payoffMonth(leftPence, monthlyPence || null, today);
  const choices = [...(debt?.rules ?? []), ...rules.filter((r) => !debt?.rules.some((x) => x.id === r.id))];
  const ruleName = choices.find((r) => r.id === ruleId)?.name;
  const backHref = debt ? `/budget/debts/${debt.id}` : "/budget?tab=debts";

  function save() {
    startPending(async () => {
      const result = await saveDebtAction(debt?.id ?? null, {
        name,
        owedPence: owedPence ?? 0,
        monthlyPence: monthlyPence || null,
        payBy: isIsoDate(payBy) ? payBy : null,
        icon,
        colour: String(colour),
        ...(ruleId !== initialRule ? { ruleId } : {}),
      });
      if (result.error) return setError({ field: result.field, message: result.error });
      markSaved();
      router.push(backHref);
    });
  }

  const amountSheet = (key: "owed" | "monthly", title: string, value: string, set: (v: string) => void) =>
    sheet === key ? (
      <AmountSheet
        title={title}
        value={value}
        onClose={() => setSheet(null)}
        onDone={(text) => {
          set(text);
          setSheet(null);
        }}
      />
    ) : null;

  return (
    <>
      <LookForm
        title={debt ? d.editDebt : d.newDebt}
        backHref={backHref}
        name={name}
        onName={setName}
        placeholder={d.placeholder}
        icon={icon}
        onIcon={setPicked}
        colour={colour}
        onColour={setColour}
        nameError={error && (error.field === "name" || !error.field) ? error.message : null}
        rows={
          <>
            {debt ? null : <PickerRow look="grouped" strong label={d.leftNow} value={owedPence ? fmt.money(owedPence) : fmt.money(0)} onOpen={() => setSheet("owed")} />}
            <PickerRow look="grouped" strong label={d.monthlyRow} value={monthlyPence ? fmt.money(monthlyPence) : d.optional} onOpen={() => setSheet("monthly")} />
            <PickerRow look="grouped" strong label={d.payByRow} value={isIsoDate(payBy) ? fmt.shortDate(payBy) : d.optional} onOpen={() => setSheet("payBy")} />
            <PickerRow look="grouped" strong label={d.recurringPayment} value={ruleName ?? d.linkOne} onOpen={() => setSheet("rule")} />
          </>
        }
        plan={month && monthlyPence ? d.plan(fmt.moneyTrim(monthlyPence), fmt.monthYear(month)) : null}
        error={error && error.field && error.field !== "name" ? error.message : null}
        submitLabel={pending ? m.common.saving : debt ? m.category.saveChanges : d.addDebt}
        submitDisabled={pending || !name.trim() || (!debt && !owedPence)}
        onSubmit={save}
      />
      {amountSheet("owed", d.leftNow, owed, setOwed)}
      {amountSheet("monthly", d.monthlyRow, monthly, setMonthly)}
      <DatePickerSheet title={d.payByRow} open={sheet === "payBy"} onClose={() => setSheet(null)} today={today} min={today} value={isIsoDate(payBy) ? payBy : today} onChange={setPayBy} />
      <ListPickerSheet
        title={d.recurringPayment}
        open={sheet === "rule"}
        onClose={() => setSheet(null)}
        options={[...choices.map((r) => ({ value: r.id, name: r.name })), { value: "", name: d.none }]}
        value={ruleId ?? ""}
        onChange={(v) => setRuleId(v || null)}
      />
    </>
  );
}
