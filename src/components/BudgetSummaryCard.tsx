"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useI18n } from "@/i18n/client";
import { SafeToSpendInfo } from "@/components/SafeToSpendInfo";
import { Icon, Money, PaceBar, StatusBadge } from "@/components/ui";
import { focusRing } from "@/components/ui/focus";
import { displaySafeToSpend, overBudgetPence, pace, type BudgetSummary, type IsoDate, type Period } from "@/lib/calc";

type BudgetSummaryCardProps = {
  summary: BudgetSummary;
  period: Period;
  /** Extra lines under the figures, e.g. money carried in from the last budget. */
  children?: ReactNode;
  /** Category names, for the daily figure's "how it's worked out" sheet. */
  categoryNames?: ReadonlyMap<string, string>;
  /** Recurring payments left to pay this budget: a last row linking to Recurring payments. */
  upcoming?: { totalPence: number; count: number; lastDate: IsoDate | null; hasRules: boolean };
};

const statusInk: Record<BudgetSummary["status"], string> = {
  on_track: "text-positive-fg",
  spending_fast: "text-warning-fg",
  out_of_budget: "text-danger-fg",
};

const noNames: ReadonlyMap<string, string> = new Map();

/**
 * The Budget tab's one summary card: status and Set new budget at the top, what is left
 * (pounds large, pence smaller), a pace bar with Today over its marker and the period's
 * first and last day under it, a pace line, then the daily figure (R4) and next budget.
 */
export function BudgetSummaryCard({ summary, period, children, categoryNames = noNames, upcoming }: BudgetSummaryCardProps) {
  const { fmt, m } = useI18n();
  const b = m.budget;
  const over = overBudgetPence(summary);
  const safe = displaySafeToSpend(summary);
  const { elapsedShare, underPacePence } = pace(summary, period);
  const spentPercent = summary.poolPence > 0 ? (summary.spentPence / summary.poolPence) * 100 : 0;
  const days = fmt.daysLeft(summary.daysLeft);
  const paceText = underPacePence >= 0 ? b.underPace(fmt.money(underPacePence)) : b.aheadOfPace(fmt.money(-underPacePence));
  const paceLine =
    over > 0
      ? b.overLine(fmt.money(over))
      : b.paceLine(Math.round(spentPercent), Math.round(elapsedShare * 100), paceText);

  return (
    <section aria-label={b.summaryLabel} className="relative flex flex-col rounded-lg bg-card px-4 pt-3 pb-3.5">
      <div className="flex h-11 items-center justify-between gap-3">
        <StatusBadge status={summary.status} />
        <Link
          href="/budget/edit"
          className={`-mr-2.5 inline-flex h-11 shrink-0 items-center gap-1.5 rounded-pill px-2.5 text-label font-semibold text-accent-fg ${focusRing}`}
        >
          <Icon name="edit" size="sm" />
          {b.setNewBudget}
        </Link>
      </div>

      <div className="flex flex-col pt-1.5">
        {over > 0 ? (
          <>
            <span className="text-caption text-danger-fg">{b.overByLabel}</span>
            <span className="text-danger-fg">
              <Money pence={over} size="hero" tone="neutral" />
            </span>
          </>
        ) : (
          <>
            <span className="text-caption text-muted">{b.leftToSpend}</span>
            <Money pence={summary.leftToSpendPence} size="hero" />
          </>
        )}
        <span className="text-caption text-muted tabular-nums">{b.ofTotal(fmt.money(summary.poolPence), days)}</span>
      </div>

      <div className="mt-1.5">
        <PaceBar
          percent={spentPercent}
          markerPercent={elapsedShare * 100}
          state={over > 0 ? "over" : "normal"}
          label={b.spentSoFar}
          valueText={paceLine}
          markerLabel={b.today}
          startLabel={fmt.dayMonth(period.start)}
          endLabel={fmt.dayMonth(period.end)}
        />
      </div>
      <p className={`mt-2.5 text-caption font-semibold tabular-nums ${statusInk[summary.status]}`}>{paceLine}</p>

      <dl className="mt-4 grid grid-cols-2 border-t border-border pt-3">
        <div className="flex min-w-0 flex-col gap-0.5 pr-3">
          <dt className="flex h-4.5 items-center text-caption whitespace-nowrap text-muted">
            {b.safePerDay}
            <SafeToSpendInfo summary={summary} periodEnd={period.end} categoryNames={categoryNames} />
          </dt>
          <dd className={`text-stat font-semibold ${safe.perDayPence <= 0 ? "text-danger-fg" : "text-text"}`}>
            <Money pence={safe.perDayPence} tone="neutral" />
          </dd>
        </div>
        <div className="flex flex-col gap-0.5 border-l border-border pl-3">
          <dt className="text-caption text-muted">{b.nextBudget}</dt>
          <dd className="text-stat font-semibold text-text">{fmt.dayMonth(period.nextStart)}</dd>
        </div>
      </dl>
      {children}
      {upcoming && (!upcoming.hasRules || (upcoming.count > 0 && upcoming.lastDate)) ? (
        <Link
          href="/expenses/recurring"
          className={`-mx-1 mt-3 flex min-h-11 items-center justify-between gap-3 rounded-field border-t border-border px-1 pt-2 text-caption ${focusRing}`}
        >
          <span className="flex items-center gap-2 font-semibold text-text">
            <Icon name="repeat" size="sm" />
            {upcoming.hasRules && upcoming.lastDate
              ? m.recurring.upcoming.leftToPayBy(fmt.money(upcoming.totalPence), fmt.dayMonth(upcoming.lastDate))
              : m.recurring.upcoming.addBills}
          </span>
          <span className="flex items-center gap-1 text-muted">
            {upcoming.hasRules ? m.recurring.upcoming.payments(upcoming.count) : null}
            <Icon name="chevron-right" size="sm" />
          </span>
        </Link>
      ) : null}
    </section>
  );
}
