"use client";

import { useRef, useState } from "react";
import { useI18n } from "@/i18n/client";
import { BottomSheet, Icon } from "@/components/ui";
import { focusRing } from "@/components/ui/focus";

type SafeToSpendInfoProps = {
  leftToSpendPence: number;
  needsLeftPence: number;
  daysLeft: number;
  /** The figure shown on the card (never below zero). */
  perDayPence: number;
};

/**
 * The ⓘ beside Safe to spend per day: a small icon with a 44px tap area that opens a sheet
 * explaining the figure, then working this budget's own numbers through step by step.
 */
export function SafeToSpendInfo({ leftToSpendPence, needsLeftPence, daysLeft, perDayPence }: SafeToSpendInfoProps) {
  const { m, fmt } = useI18n();
  const b = m.budget;
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const free = leftToSpendPence - needsLeftPence;
  const rows: [string, string, boolean?][] = [
    [b.totalLeft, fmt.money(leftToSpendPence)],
    [b.needsLeft, `− ${fmt.money(needsLeftPence)}`],
    [b.freeToSpend, fmt.money(free)],
    [b.daysLeftToday, `÷ ${daysLeft}`],
    [b.safePerDay, fmt.money(perDayPence), true],
  ];

  function close() {
    setOpen(false);
    button.current?.focus();
  }

  return (
    <>
      <button
        ref={button}
        type="button"
        aria-label={b.safeInfo}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className={`-my-3.25 -mr-3.5 -ml-2.5 flex size-11 shrink-0 items-center justify-center rounded-pill text-muted ${focusRing}`}
      >
        <Icon name="info" size="sm" />
      </button>
      <BottomSheet open={open} onClose={close} title={b.safePerDay}>
        <div className="flex flex-col gap-4 text-body text-text">
          <p>{b.safeNote}</p>
          <ul aria-label={b.safeHow} className="rounded-md bg-card-raised px-4 py-1 tabular-nums">
            {rows.map(([label, value, total], i) => (
              <li
                key={label}
                className={`flex items-baseline justify-between gap-4 py-2.5 ${i > 0 ? "border-t border-border" : ""} ${total ? "font-semibold" : ""}`}
              >
                <span className={total ? "text-text" : "text-muted"}>{label}</span>
                <span className="text-right">{value}</span>
              </li>
            ))}
          </ul>
          <p className="text-caption text-muted">{free <= 0 ? b.safeBelowZero(fmt.money(0)) : b.safeExplain.trim()}</p>
        </div>
      </BottomSheet>
    </>
  );
}
