"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { useI18n } from "@/i18n/client";
import { BottomSheet, Button, FieldError, SegmentedControl, TextInput, Tip } from "@/components/ds";
import { validateTripCost, type TripCostInput } from "@/lib/validation/trip";

type Props = {
  open: boolean;
  onClose: () => void;
  onSave: (cost: TripCostInput) => void;
  /** What adding this amount does to the spending money (H1-11, H3-7), or null before there's an amount. */
  effect?: (amountPence: number) => ReactNode;
};

/**
 * Add a cost (H1-11 while planning, H3-7 while away): Name and Amount, Estimate or Booked, a line on
 * estimates, and what it does to the spending money and the daily figure. Done closes it.
 */
export function TripCostSheet({ open, onClose, onSave, effect }: Props) {
  const i18n = useI18n();
  const { m, fmt } = i18n;
  const t_ = m.trips;
  const v = m.tripView;
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [kind, setKind] = useState<"estimate" | "booked">("estimate");
  const [error, setError] = useState<string | null>(null);
  const pence = fmt.parseOptional(amount);

  function submit(e: FormEvent) {
    e.preventDefault();
    // The sheet can open from inside another form (New trip): its submit stays here.
    e.stopPropagation();
    const booked = kind === "booked";
    const checked = validateTripCost({ name, plannedPence: pence ?? -1, paidPence: booked ? pence : null, booked }, i18n);
    if (!checked.ok) return setError(checked.error);
    setError(null);
    setName("");
    setAmount("");
    setKind("estimate");
    onSave(checked.input);
  }

  return (
    <BottomSheet open={open} onClose={onClose} title={t_.addCost} dismiss="done">
      <form onSubmit={submit} noValidate className="flex flex-col gap-3">
        <TextInput label={t_.name} leading={t_.name} value={name} onChange={(e) => setName(e.target.value)} placeholder={t_.costPlaceholder} align="end" autoComplete="off" />
        <TextInput label={t_.costAmount} leading={t_.costAmount} value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" align="end" autoComplete="off" placeholder={fmt.money(0)} />
        {error ? <FieldError>{error}</FieldError> : null}
        <SegmentedControl
          label={v.howSure}
          options={[
            { value: "estimate", label: t_.estimate },
            { value: "booked", label: t_.booked },
          ]}
          value={kind}
          onChange={setKind}
          size="card"
        />
        {kind === "estimate" ? <p className="-mt-1 text-caption text-muted">{v.estimateCaption}</p> : null}
        {effect && pence !== null && pence > 0 ? <Tip tone="info">{effect(pence)}</Tip> : null}
        <Button size="bottom" variant="primary" type="submit">
          {t_.saveCost}
        </Button>
      </form>
    </BottomSheet>
  );
}
