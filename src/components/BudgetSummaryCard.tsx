"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useI18n } from "@/i18n/client";
import { SafeToSpendInfo } from "@/components/SafeToSpendInfo";
import { Card, Money, PaceBar, StatusBadge } from "@/components/ui";
import { focusRing } from "@/components/ui/focus";
import { displaySafeToSpend, overBudgetPence, pace, type BudgetSummary, type Period } from "@/lib/calc";

type BudgetSummaryCardProps = {
  summary: BudgetSummary;
  period: Period;
  /** Extra lines under the figures, e.g. money carried in from the last budget. */
  children?: ReactNode;
};

/**
 * The Budget tab's one summary card: status and Set new budget at the top, what is left,
 * a pace bar (spending against the days passed), then safe to spend per day and next budget.
 */
export function BudgetSummaryCard({ summary, period, children }: BudgetSummaryCardProps) {
  const { fmt, m } = useI18n();
  const b = m.budget;
  const over = overBudgetPence(summary);
  const safe = displaySafeToSpend(summary);
  const { elapsedShare, underPacePence } = pace(summary, period);
  const spentPercent = summary.poolPence > 0 ? (summary.spentPence / summary.poolPence) * 100 : 0;
  const days = fmt.daysLeft(summary.daysLeft);
  const paceText =
    over > 0
      ? days
      : `${underPacePence >= 0 ? b.underPace(fmt.money(underPacePence)) : b.aheadOfPace(fmt.money(-underPacePence))} · ${days}`;

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <StatusBadge status={summary.status} />
          <span className="text-caption text-muted">{fmt.periodRange(period.start, period.end)}</span>
        </div>
        <Link
          href="/budget/edit"
          className={`-mr-2 inline-flex min-h-11 shrink-0 items-center rounded-pill px-2 text-body font-semibold text-accent-fg ${focusRing}`}
        >
          {b.setNewBudget}
        </Link>
      </div>

      <div className="flex flex-col gap-1">
        {over > 0 ? (
          <p className="flex flex-col text-danger-fg">
            <span className="text-caption">{b.overByLabel}</span>
            <Money pence={over} size="display" tone="neutral" />
          </p>
        ) : (
          <>
            <span className="text-caption text-muted">{b.leftToSpend}</span>
            <Money pence={summary.leftToSpendPence} size="display" />
          </>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <PaceBar
          percent={spentPercent}
          markerPercent={elapsedShare * 100}
          state={over > 0 ? "over" : "normal"}
          label={b.spentSoFar}
          valueText={paceText}
        />
        <p className="text-caption text-muted">{paceText}</p>
      </div>

      <dl className="grid grid-cols-2 gap-3 border-t border-border pt-3">
        <div className="flex flex-col gap-1">
          <dt className="text-caption text-muted">{b.safePerDay}</dt>
          <dd className="flex items-center gap-1 text-title font-semibold text-text">
            <Money pence={safe.perDayPence} />
            <SafeToSpendInfo
              leftToSpendPence={summary.leftToSpendPence}
              needsLeftPence={summary.needsLeftPence}
              daysLeft={summary.daysLeft}
              safeToSpendPerDayPence={safe.perDayPence}
              belowZero={safe.belowZero}
            />
          </dd>
        </div>
        <div className="flex flex-col gap-1">
          <dt className="text-caption text-muted">{b.nextBudget}</dt>
          <dd className="text-title font-semibold text-text">{fmt.shortDate(period.nextStart)}</dd>
        </div>
      </dl>
      {children}
    </Card>
  );
}
