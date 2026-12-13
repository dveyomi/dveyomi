"use client";

import { useI18n } from "@/i18n/client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { saveDebtAction } from "@/app/(app)/budget/debtActions";
import { AmountInput, Button, iconNames, TextField, type IconName, type Series } from "@/components/ui";
import { payoffMonth, type IsoDate } from "@/lib/calc";
import type { DebtView } from "@/lib/data/debts";
import { MAX_NAME_LENGTH } from "@/lib/validation/common";
import { isIsoDate } from "@/lib/validation/expense";
import { parseColour, suggestIcon } from "./categoryIcon";
import { ColourSwatches, IconPreviewPicker } from "./LookPickers";

/**
 * Add / Edit debt (board 14e), the same shape as Add fund: an icon from the name, the name, a
 * colour, what is left to pay (new debts only: Adjust balance changes it later), an optional
 * monthly payment and pay-off date, and when it is paid off at that rate.
 */
export function DebtForm({ debt, suggestedColour, today }: { debt: DebtView | null; suggestedColour: string; today: IsoDate }) {
  const { fmt, m } = useI18n();
  const d = m.debts;
  const router = useRouter();
  const [name, setName] = useState(debt?.name ?? "");
  const [picked, setPicked] = useState<IconName | null>(iconNames.find((n) => n === debt?.icon) ?? null);
  const [colour, setColour] = useState<Series>(parseColour(debt?.colour) ?? parseColour(suggestedColour) ?? 1);
  const [owed, setOwed] = useState("");
  const [monthly, setMonthly] = useState(debt?.monthlyPence ? fmt.inputText(debt.monthlyPence) : "");
  const [payBy, setPayBy] = useState<string>(debt?.payBy ?? "");
  const [error, setError] = useState<{ field?: string; message: string } | null>(null);
  const [pending, startPending] = useTransition();
  const icon: IconName | null = picked ?? suggestIcon(name) ?? (name.trim() ? "hand-coins" : null);
  const owedPence = debt ? debt.owedPence : fmt.parseOptional(owed);
  const monthlyPence = fmt.parseOptional(monthly);
  const leftPence = debt ? debt.leftPence : (owedPence ?? 0);
  const month = payoffMonth(leftPence, monthlyPence || null, today);

  function save() {
    startPending(async () => {
      const result = await saveDebtAction(debt?.id ?? null, {
        name,
        owedPence: owedPence ?? 0,
        monthlyPence: monthlyPence || null,
        payBy: isIsoDate(payBy) ? payBy : null,
        icon,
        colour: String(colour),
      });
      if (result.error) return setError({ field: result.field, message: result.error });
      router.push(debt ? `/budget/debts/${debt.id}` : "/budget?tab=debts");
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
      <IconPreviewPicker icon={icon} colour={colour} onPick={setPicked} hint={d.iconHint} changeLabel={m.category.changeIcon} chooseLabel={d.chooseIcon} testId="debt-preview" />
      <TextField
        label={d.name}
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={MAX_NAME_LENGTH}
        autoComplete="off"
        placeholder={d.placeholder}
        required
        error={error && (error.field === "name" || !error.field) ? error.message : null}
      />
      <ColourSwatches value={colour} onChange={setColour} label={d.colour} />
      {debt ? null : <AmountInput label={d.leftNow} value={owed} onChange={setOwed} required error={error?.field === "owed" ? error.message : null} />}
      <AmountInput label={d.monthly} value={monthly} onChange={setMonthly} allowZero error={error?.field === "monthly" ? error.message : null} />
      <TextField label={d.payBy} type="date" value={payBy} min={today} onChange={(e) => setPayBy(e.target.value)} error={error?.field === "payBy" ? error.message : null} />
      {month && monthlyPence ? <p className="text-body text-text">{d.plan(fmt.moneyTrim(monthlyPence), fmt.monthYear(month))}</p> : null}
      <div className="mt-auto pt-4">
        <Button type="submit" variant="primary" size="lg" fullWidth disabled={pending || !name.trim()}>
          {pending ? m.common.saving : debt ? m.category.saveChanges : d.addDebt}
        </Button>
      </div>
    </form>
  );
}
