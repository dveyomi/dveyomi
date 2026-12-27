"use client";

import { useI18n } from "@/i18n/client";
import { FieldError, PickerGroup, PickerRow, SegmentedControl, SelectPill, TextInput } from "@/components/ds";
import type { Frequency } from "@/lib/calc";
import { MAX_NOTES_LENGTH, type ExpenseField } from "@/lib/validation/expense";

/** The expense form's choices (ExpenseForm.tsx): card or cash, the detail rows, and Note. */

type ErrorFor = (field: ExpenseField) => string | undefined;

/** Card or cash, right under the amount (nothing at home, R27): a switch, or with two cash currencies or more a pill that opens the list. */
export function PaidWithField({ paidWith, currencies, onPick, onOpen }: { paidWith: { cash: boolean; value: string } | null; currencies: string[]; onPick: (to: "card" | "cash") => void; onOpen: () => void }) {
  const c = useI18n().m.cash;
  if (!paidWith) return null;
  if (currencies.length > 1) return <SelectPill icon={paidWith.cash ? "wallet" : "credit-card"} label={c.paidWith} value={paidWith.value} onOpen={onOpen} />;
  return (
    <SegmentedControl
      label={c.paidWith}
      size="inline"
      value={paidWith.cash ? "cash" : "card"}
      onChange={onPick}
      options={[
        { value: "card", label: c.card, icon: "credit-card" },
        { value: "cash", label: c.cashChoice, icon: "wallet" },
      ]}
    />
  );
}

/** Date with Repeat in one box (Date alone for cash, which can't repeat), then Trip and Paid from when they apply. */
export function DetailRows({
  dateLabel,
  canRepeat,
  repeat,
  trip,
  paidFrom,
  errorFor,
  onOpen,
}: {
  dateLabel: string;
  canRepeat: boolean;
  /** Null is Never. */
  repeat: Frequency | null;
  trip: { value: string; hint: string | null } | null;
  paidFrom: string | null;
  errorFor: ErrorFor;
  onOpen: (sheet: "date" | "repeat" | "trip" | "from") => void;
}) {
  const { m } = useI18n();
  const f = m.expenseForm;
  return (
    <>
      <div className="flex flex-col gap-1.5">
        {canRepeat ? (
          <PickerGroup>
            <PickerRow look="joined" icon="calendar" label={f.date} value={dateLabel} onOpen={() => onOpen("date")} />
            <PickerRow look="joined" icon="repeat" label={m.repeat.label} value={repeat ? m.repeat.chosen[repeat] : m.repeat.never} onOpen={() => onOpen("repeat")} />
          </PickerGroup>
        ) : (
          <PickerRow icon="calendar" label={f.date} value={dateLabel} onOpen={() => onOpen("date")} />
        )}
        <FieldError announce>{errorFor("date")}</FieldError>
        <FieldError announce>{errorFor("repeat")}</FieldError>
      </div>
      {trip ? (
        <div className="flex flex-col gap-1.5">
          <PickerRow icon="plane" label={f.trip} value={trip.value} onOpen={() => onOpen("trip")} />
          {trip.hint ? <p className="px-1 text-caption text-muted">{trip.hint}</p> : null}
          <FieldError announce>{errorFor("trip")}</FieldError>
        </div>
      ) : null}
      {paidFrom !== null ? (
        <div className="flex flex-col gap-1.5">
          <PickerRow icon="savings" label={f.paidFrom} value={paidFrom} onOpen={() => onOpen("from")} />
          <FieldError announce>{errorFor("fund")}</FieldError>
        </div>
      ) : null}
    </>
  );
}

/** Note, as tall as the rows above it (Expense and Saving). */
export function NoteField({ value, error, onChange }: { value: string; error: string | undefined; onChange: (note: string) => void }) {
  const f = useI18n().m.expenseForm;
  return <TextInput size="row" label={f.notePlaceholder} placeholder={f.notePlaceholder} value={value} onChange={(e) => onChange(e.target.value)} error={error} maxLength={MAX_NOTES_LENGTH} autoComplete="off" />;
}
