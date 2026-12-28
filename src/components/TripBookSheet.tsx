"use client";

import { useState, type FormEvent } from "react";
import { useI18n } from "@/i18n/client";
import { BottomSheet, Button, Emphasis, FieldError, TextInput, Tip } from "@/components/ds";

type Props = {
  open: boolean;
  name: string;
  estimatePence: number;
  onClose: () => void;
  /** The real price, in pence. */
  onSave: (paidPence: number) => void;
  /** The plan with this price: spending money and a day. */
  effect: (paidPence: number) => { spendingPence: number; perDayPence: number };
};

/**
 * "Flights booked" (H1-12): you estimated £600, what did it cost? The real price, then what it does to the
 * spending money and a day (up or down), and Mark as booked. On a saved trip that adds or links the
 * expense that paid it (FX3).
 */
export function TripBookSheet({ open, name, estimatePence, onClose, onSave, effect }: Props) {
  const { m, fmt } = useI18n();
  const t_ = m.trips;
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const pence = fmt.parseOptional(text);
  const asked = t_.youEstimated(fmt.moneyTrim(estimatePence), name);
  const after = pence !== null && pence >= 0 ? effect(pence) : null;
  const line = after ? (pence! <= estimatePence ? t_.goesUpTo : t_.goesDownTo)(fmt.moneyTrim(after.spendingPence), fmt.moneyWhole(after.perDayPence)) : null;

  function submit(e: FormEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (pence === null || pence < 0) return setError(m.tripChecks.costAmount);
    setError(null);
    setText("");
    onSave(pence);
  }

  return (
    <BottomSheet open={open} onClose={onClose} title={t_.bookedTitle(name)} dismiss="done">
      <form onSubmit={submit} noValidate className="flex flex-col gap-3">
        <p className="text-label">
          <Emphasis text={asked.text} bold={asked.bold} />
        </p>
        <TextInput label={t_.realPrice} leading={t_.realPrice} value={text} onChange={(e) => setText(e.target.value)} inputMode="decimal" align="end" autoComplete="off" placeholder={fmt.money(0)} />
        {error ? <FieldError>{error}</FieldError> : null}
        {line ? (
          <Tip tone="info">
            <Emphasis text={line.text} bold={line.bold} />
          </Tip>
        ) : null}
        <Button size="bottom" variant="primary" type="submit">
          {t_.markBooked}
        </Button>
      </form>
    </BottomSheet>
  );
}
