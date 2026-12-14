"use client";

import { useI18n } from "@/i18n/client";
import { useState, type FormEvent } from "react";
import { AmountInput, BottomSheet, Button, Icon, RadioSegments, TextField } from "@/components/ui";
import { focusRing } from "@/components/ui/focus";
import { searchFlags } from "@/lib/calc";
import { validateTripCost, type TripCostInput } from "@/lib/validation/trip";

/** A trip's flag, or a plane for none: the round mark trips show everywhere. */
export function TripFlag({ flag, size = "md" }: { flag: string | null; size?: "md" | "lg" }) {
  const box = size === "lg" ? "size-12 text-stat" : "size-10 text-heading";
  return (
    <span aria-hidden className={`flex ${box} shrink-0 items-center justify-center rounded-pill bg-card-raised leading-none`}>
      {flag ?? <Icon name="plane" />}
    </span>
  );
}

/** Choose a flag (boards 1e·1–1e·4): search countries, or no flag (a plane). */
export function FlagSheet({ onPick, onClose }: { onPick: (flag: string | null) => void; onClose: () => void }) {
  const { m } = useI18n();
  const t_ = m.trips;
  const [query, setQuery] = useState("");
  const countries = searchFlags(query);
  const row = `flex min-h-11 w-full items-center gap-3 rounded-md px-2 text-left text-row text-text hover:bg-card-raised ${focusRing}`;
  return (
    <BottomSheet open onClose={onClose} title={t_.chooseFlag} dismiss="cancel">
      <div className="flex flex-col gap-3">
        <TextField label={t_.searchCountries} value={query} onChange={(e) => setQuery(e.target.value)} autoComplete="off" autoFocus />
        <ul className="flex max-h-[50vh] flex-col overflow-y-auto">
          <li>
            <button type="button" className={row} onClick={() => onPick(null)}>
              <Icon name="plane" />
              {t_.noFlag}
            </button>
          </li>
          {countries.map((c) => (
            <li key={c.code}>
              <button type="button" className={row} onClick={() => onPick(c.flag)} aria-label={`${c.flag} ${c.name}`}>
                <span aria-hidden className="text-heading leading-none">
                  {c.flag}
                </span>
                {c.name}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </BottomSheet>
  );
}

/** Add (or edit) a known cost (boards 1i–1k): what it is, the amount, and whether it is booked. */
export function TripCostSheet({
  initial,
  onSave,
  onClose,
}: {
  initial?: TripCostInput;
  onSave: (cost: TripCostInput) => void | Promise<void>;
  onClose: () => void;
}) {
  const i18n = useI18n();
  const { m, fmt } = i18n;
  const t_ = m.trips;
  const [name, setName] = useState(initial?.name ?? "");
  const [amount, setAmount] = useState(initial ? fmt.inputText(initial.booked && initial.paidPence !== null ? initial.paidPence : initial.plannedPence) : "");
  const [kind, setKind] = useState<"estimate" | "booked">(initial?.booked ? "booked" : "estimate");
  const [error, setError] = useState<string | null>(null);

  function submit(e: FormEvent) {
    e.preventDefault();
    // The sheet can open from inside another form (New trip): don't let its submit reach that form.
    e.stopPropagation();
    const pence = fmt.parseOptional(amount);
    const booked = kind === "booked";
    const checked = validateTripCost({ name, plannedPence: booked && initial ? initial.plannedPence : (pence ?? -1), paidPence: booked ? pence : null, booked }, i18n);
    if (!checked.ok) return setError(checked.error);
    void onSave(checked.input);
  }

  return (
    <BottomSheet open onClose={onClose} title={t_.addCost} dismiss="cancel">
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <TextField label={t_.costName} value={name} onChange={(e) => setName(e.target.value)} placeholder={t_.costPlaceholder} autoComplete="off" autoFocus />
        <AmountInput label={t_.costAmount} value={amount} onChange={setAmount} allowZero error={error} />
        <RadioSegments
          label={t_.costKind}
          options={[
            { value: "estimate", label: t_.estimate },
            { value: "booked", label: t_.booked },
          ]}
          value={kind}
          onChange={setKind}
        />
        <Button type="submit" variant="primary" size="lg" fullWidth>
          {t_.saveCost}
        </Button>
      </form>
    </BottomSheet>
  );
}
