"use client";

import { useRef, useState } from "react";
import { useI18n } from "@/i18n/client";
import { BottomSheet, Icon } from "@/components/ui";
import { focusRing } from "@/components/ui/focus";
import { displaySafeToSpend, type BudgetSummary, type IsoDate } from "@/lib/calc";

type SafeToSpendInfoProps = {
  summary: BudgetSummary;
  /** The budget's last day: days left run from today to it. */
  periodEnd: IsoDate;
  /** Category names, to list what each need category holds back. */
  categoryNames: ReadonlyMap<string, string>;
};

type Row = { label: string; detail?: string; value: string };

/**
 * The ⓘ beside the daily figure: a small icon with a 44px tap area that opens the "how it's
 * worked out" sheet (D1i, R6): left to spend, less essentials still to buy (each need category
 * listed), less bills still due, is free to spend, divided by the days left (today included).
 */
export function SafeToSpendInfo({ summary, periodEnd, categoryNames }: SafeToSpendInfoProps) {
  const { m, fmt } = useI18n();
  const b = m.budget;
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const { perDayPence, belowZero } = displaySafeToSpend(summary);
  const essentials = summary.essentials
    .filter((e) => categoryNames.has(e.categoryId))
    .map((e) => `${categoryNames.get(e.categoryId)} ${fmt.money(e.pence)}`)
    .join(" · ");
  const rows: Row[] = [
    { label: b.leftToSpend, value: fmt.money(summary.leftToSpendPence) },
    { label: b.essentialsLeft, detail: essentials || undefined, value: `− ${fmt.money(summary.essentialsPence)}` },
    {
      label: b.billsDue,
      detail:
        summary.billsDueCount > 0 && summary.billsDueLastDate
          ? b.billsBy(m.recurring.upcoming.payments(summary.billsDueCount), fmt.dayMonth(summary.billsDueLastDate))
          : undefined,
      value: `− ${fmt.money(summary.billsDuePence)}`,
    },
    { label: b.freeToSpend, value: fmt.money(Math.max(0, summary.freeToSpendPence)) },
    { label: b.daysLeftLabel, detail: b.todayTo(fmt.dayMonth(periodEnd)), value: `÷ ${summary.daysLeft}` },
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
      <BottomSheet open={open} onClose={close} title={b.perDay(fmt.money(perDayPence))}>
        <div className="flex flex-col gap-4 text-body text-text">
          <p>{b.safeNote}</p>
          <ul aria-label={b.safeHow} className="rounded-md bg-card-raised px-4 py-1 tabular-nums">
            {rows.map(({ label, detail, value }, i) => (
              <li key={label} className={`flex items-baseline justify-between gap-4 py-2.5 ${i > 0 ? "border-t border-border" : ""}`}>
                <span className="flex min-w-0 flex-col">
                  <span className="text-muted">{label}</span>
                  {detail ? <span className="text-caption text-muted">{detail}</span> : null}
                </span>
                <span className="shrink-0 text-right">{value}</span>
              </li>
            ))}
          </ul>
          <p className="text-caption text-muted">{belowZero ? b.safeBelowZero(fmt.money(0)) : b.safeTip}</p>
        </div>
      </BottomSheet>
    </>
  );
}
