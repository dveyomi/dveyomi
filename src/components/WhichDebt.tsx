"use client";

import { useI18n } from "@/i18n/client";
import { useId } from "react";
import { ChoiceChip } from "@/components/ui";
import { debtLeft } from "@/lib/calc";
import { FieldError } from "@/components/ds";

export type DebtOption = { id: string; name: string; leftPence: number };

type WhichDebtProps = {
  debts: DebtOption[];
  /** The picked debt's id, or null for None. */
  value: string | null;
  onChange: (debtId: string | null) => void;
  /** The expense's amount so far, for the line under the chips (null while it isn't a valid amount). */
  amountPence: number | null;
  /** The category it counts in, named in that line. */
  categoryName: string;
  error?: string | null;
};

/**
 * Which debt? on the Add form (board 14d): one chip per debt still being paid, and None. The line
 * underneath says what saving does: it counts in the budget, and brings the debt down (or pays it off).
 */
export function WhichDebt({ debts, value, onChange, amountPence, categoryName, error }: WhichDebtProps) {
  const { fmt, m } = useI18n();
  const d = m.debts;
  const labelId = useId();
  const picked = debts.find((x) => x.id === value) ?? null;
  const after = picked ? debtLeft(picked.leftPence, amountPence ?? 0) : null;
  const hint = !picked ? d.hintNone(categoryName) : after === 0 ? d.hintPaysOff(categoryName, picked.name) : d.hintDown(categoryName, picked.name, fmt.money(after ?? picked.leftPence));
  const options = [...debts.map((x) => ({ id: x.id as string | null, name: x.name })), { id: null, name: d.none }];

  return (
    <div className="flex flex-col gap-2">
      <span id={labelId} className="text-caption font-semibold text-muted">
        {d.whichDebt}
      </span>
      <div role="radiogroup" aria-labelledby={labelId} className="flex flex-wrap gap-x-2 gap-y-2.5">
        {options.map((o) => (
          <ChoiceChip key={o.id ?? "none"} role="radio" label={o.name} checked={o.id === value} onClick={() => onChange(o.id)} />
        ))}
      </div>
      <p className="text-caption text-muted">{hint}</p>
      {error ? <FieldError announce>{error}</FieldError> : null}
    </div>
  );
}
