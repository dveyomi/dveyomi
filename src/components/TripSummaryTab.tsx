"use client";

import Link from "next/link";
import { useId, type ReactNode } from "react";
import { useI18n } from "@/i18n/client";
import { Badge, Button, Card, EmptyState } from "@/components/ui";
import { focusRing } from "@/components/ui/focus";
import { chartBuckets, comparePerDay, paidSplit, summariseTrip, tripDaysSoFar, type IsoDate } from "@/lib/calc";
import { formatLocal } from "@/lib/cashCurrency";
import type { Trip, TripTxn } from "@/lib/data/trips";
import { openTripBudget } from "./TripEditor";
import { TripDayChart } from "./TripDayChart";

type TripSummaryTabProps = {
  trip: Pick<Trip, "id" | "startDate" | "endDate" | "budgetPence">;
  /** The trip's expenses, newest first. */
  txns: TripTxn[];
  today: IsoDate;
  /** Spending a day on the user's other trips, or null with none to compare. */
  othersAveragePence: number | null;
  /** Cash still held in the currencies of the trip's cash expenses. */
  cashLeft: { currency: string; leftLocal: number }[];
  /** The budget's plan card (boards E4–E7), shown in place of the spent card; null without a budget. */
  plan: ReactNode;
  /** The stops card (board A1). */
  stops: ReactNode;
};

const card = "flex flex-col gap-3";

/**
 * A trip's Summary tab. With a budget, its plan; without one, what was spent (so far, a day and
 * today, against the user's other trips, board J11; once finished with how that compares, J16), or
 * before it starts, an offer to save for it (J08). Then stops, each day's spending, and how it was
 * paid, with the cash still held opening Cash.
 */
export function TripSummaryTab({ trip, txns, today, othersAveragePence, cashLeft, plan, stops }: TripSummaryTabProps) {
  const { m, fmt, locale } = useI18n();
  const t_ = m.trips;
  const ids = { spent: useId(), chart: useId(), paid: useId() };
  const range = { start: trip.startDate, end: trip.endDate };
  const started = today >= trip.startDate;
  const finished = today > trip.endDate;
  const spentPence = txns.reduce((sum, t) => sum + t.amountPence, 0);
  const days = tripDaysSoFar(range, today);
  const perDay = days > 0 ? Math.round(spentPence / days) : 0;
  const todayPence = txns.reduce((sum, t) => sum + (t.date === today ? t.amountPence : 0), 0);
  const split = paidSplit(txns);
  const leftover = cashLeft.filter((p) => p.leftLocal > 0);
  const setBudget = (
    <Button variant="ghost" onClick={openTripBudget}>
      {t_.setBudget}
    </Button>
  );

  let headline: ReactNode = plan;
  if (!plan && !started)
    headline = (
      <>
        <Card>
          <EmptyState icon="plane" title={t_.nothingYet} body={t_.nothingYetBody(fmt.dayMonth(trip.startDate))} />
        </Card>
        {trip.budgetPence === null ? (
          <Card>
            <EmptyState icon="savings" title={t_.saveForIt} body={t_.saveForItBody} action={setBudget} />
          </Card>
        ) : null}
      </>
    );
  else if (!plan) {
    const compare = othersAveragePence !== null ? comparePerDay(perDay, othersAveragePence) : null;
    headline = (
      <Card as="section" labelledBy={ids.spent} className={card}>
        <div className="flex flex-col">
          <h2 id={ids.spent} className="text-caption text-muted">
            {finished ? t_.youSpent : t_.spentSoFar}
          </h2>
          <span className="text-display font-semibold text-text tabular-nums">{fmt.money(spentPence)}</span>
        </div>
        <p className="text-body text-text">{finished ? t_.aDay(fmt.money(perDay)) : t_.aDayToday(fmt.money(perDay), fmt.money(todayPence))}</p>
        {othersAveragePence !== null || (!finished && trip.budgetPence === null) ? (
          <div className="flex min-h-11 items-center justify-between gap-2 border-t border-border pt-3">
            <span className="text-body text-muted">{othersAveragePence !== null ? t_.otherTrips(fmt.moneyWhole(othersAveragePence)) : null}</span>
            {finished && compare ? (
              compare.direction === "same" ? (
                <Badge tone="neutral">{t_.sameADay}</Badge>
              ) : compare.direction === "less" ? (
                <Badge tone="positive" icon="check">
                  {t_.lessADay(fmt.moneyWhole(compare.diffPence))}
                </Badge>
              ) : (
                <Badge tone="warning" icon="arrow-up">
                  {t_.moreADay(fmt.moneyWhole(compare.diffPence))}
                </Badge>
              )
            ) : !finished && trip.budgetPence === null ? (
              setBudget
            ) : null}
          </div>
        ) : null}
      </Card>
    );
  }

  const size = chartBuckets(trip.startDate, trip.endDate);
  const chartTitle = size === "day" ? t_.chartDay : size === "week" ? t_.chartWeek : t_.chartMonth;
  const summary = summariseTrip(txns, range);

  return (
    <div className="flex flex-col gap-4">
      {headline}
      {stops}
      {started ? (
        <Card as="section" labelledBy={ids.chart} className={card}>
          <div className="flex items-baseline justify-between gap-3">
            <h2 id={ids.chart} className="text-heading font-semibold text-text">
              {chartTitle}
            </h2>
            <span className="text-caption text-muted">{t_.averageADay(fmt.money(perDay))}</span>
          </div>
          <TripDayChart start={trip.startDate} end={trip.endDate} days={summary.days} today={today} />
        </Card>
      ) : null}
      {spentPence > 0 ? (
        <Card as="section" labelledBy={ids.paid} className={card}>
          <div className="flex items-baseline justify-between gap-3 text-body">
            <h2 id={ids.paid} className="font-semibold text-text">
              {t_.howPaid}
            </h2>
            <span className="text-muted">{split.cashPence > 0 ? t_.splitPercent(split.cardPercent, split.cashPercent) : t_.allCard}</span>
          </div>
          <div aria-hidden className="flex h-2 gap-0.5 overflow-hidden rounded-pill bg-track">
            {split.cardPercent > 0 ? <span className="bg-accent" style={{ width: `${split.cardPercent}%` }} /> : null}
            {split.cashPercent > 0 ? <span className="flex-1 bg-accent-2" /> : null}
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-caption text-muted">
            <span>{t_.cardAmount(fmt.money(split.cardPence))}</span>
            {split.cashPence > 0 || leftover.length > 0 ? (
              <span>
                {t_.cashAmount(fmt.money(split.cashPence))}
                {leftover.length > 0 ? (
                  <>
                    {" · "}
                    <Link href="/expenses/cash" className={`font-semibold text-accent-fg ${focusRing}`}>
                      {t_.cashLeftLink(leftover.map((p) => formatLocal(p.leftLocal, p.currency, locale)).join(", "))}
                    </Link>
                  </>
                ) : null}
              </span>
            ) : null}
          </div>
        </Card>
      ) : null}
    </div>
  );
}
