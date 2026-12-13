"use client";

import { useI18n } from "@/i18n/client";
import { useState } from "react";
import { BottomSheet, Icon } from "@/components/ui";
import { focusRing } from "@/components/ui/focus";
import type { Frequency } from "@/lib/calc";
import { FREQUENCIES } from "@/lib/validation/expense";

type RepeatFieldsProps = {
  /** How often it repeats, or null for never. */
  value: Frequency | null;
  onChange: (value: Frequency | null) => void;
};

/**
 * The Add expense form's Repeat (§5.8): a small button beside Note reading
 * "Repeat: Never" that opens a sheet of Never and the five frequencies.
 * Saving with a frequency makes the expense the first payment of a recurring
 * payment that is added automatically from then on.
 */
export function RepeatFields({ value, onChange }: RepeatFieldsProps) {
  const { m } = useI18n();
  const r = m.repeat;
  const [open, setOpen] = useState(false);
  const current = value ? r.frequency[value] : r.never;
  const choices: { value: Frequency | null; label: string }[] = [
    { value: null, label: r.never },
    ...FREQUENCIES.map((f) => ({ value: f, label: r.frequency[f] })),
  ];
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={r.button(current)}
        onClick={() => setOpen(true)}
        className={`flex h-12 shrink-0 items-center gap-2 rounded-pill border px-4 text-row font-medium ${focusRing} ${
          value ? "border-accent-fg bg-accent-tint text-accent-tint-ink" : "border-border-field bg-card text-text hover:bg-card-raised"
        }`}
      >
        <Icon name="repeat" size="sm" />
        <span>{value ? current : r.label}</span>
      </button>
      <BottomSheet open={open} onClose={() => setOpen(false)} title={r.label}>
        <p className="mb-2 text-caption text-muted">{r.description}</p>
        <div role="radiogroup" aria-label={r.howOften} className="flex flex-col">
          {choices.map((c) => (
            <button
              key={c.value ?? "never"}
              type="button"
              role="radio"
              aria-checked={value === c.value}
              onClick={() => {
                onChange(c.value);
                setOpen(false);
              }}
              className={`flex min-h-12 items-center justify-between gap-3 border-b border-border text-left text-row text-text last:border-b-0 ${value === c.value ? "font-semibold" : ""} ${focusRing}`}
            >
              {c.label}
              {value === c.value ? (
                <span className="text-accent-fg">
                  <Icon name="check" />
                </span>
              ) : null}
            </button>
          ))}
        </div>
      </BottomSheet>
    </>
  );
}
