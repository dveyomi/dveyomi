"use client";

import Link from "next/link";
import { useId, type ReactNode } from "react";
import { useI18n } from "@/i18n/client";
import { EmptyState, FlagCircle, ListCard, ListRow, focusRing } from "@/components/ds";
import { daysBetween, flagFor, shortTripRange, tripLength, type IsoDate } from "@/lib/calc";
import type { Trip } from "@/lib/data/trips";

/** What each row needs beyond the trip: spent so far, spent today, and what's saved towards its budget. */
export type TripFacts = { spentPence: number; todayPence: number; savedPence: number | null };

type TripsOverviewProps = {
  today: IsoDate;
  now: Trip[];
  coming: Trip[];
  past: Trip[];
  facts: Record<string, TripFacts>;
  /** Spending a day over the trips so far, or null before any. */
  averagePence: number | null;
};

function Group({ label, trips, add, row }: { label: string; trips: Trip[]; add?: ReactNode; row: (t: Trip) => ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2">
      <div className="mx-1 flex min-h-icon-button items-center justify-between gap-3">
        <h2 id={id} className="text-row font-semibold">
          {label}
        </h2>
        {add}
      </div>
      <ListCard startsWith="row">
        <ul aria-label={label}>
          {trips.map((t) => (
            <li key={t.id}>{row(t)}</li>
          ))}
        </ul>
      </ListCard>
    </section>
  );
}

/**
 * The Trips list (H1-2): Now, Coming up and Past, each heading over a card of rows that open the trip,
 * with Add a trip beside the first heading and the average a day underneath. A group with no trips has
 * no heading (H4-9). With no trips at all, the empty page (H1-1).
 */
export function TripsOverview({ today, now, coming, past, facts, averagePence }: TripsOverviewProps) {
  const { m, fmt, locale } = useI18n();
  const t_ = m.trips;

  if (now.length + coming.length + past.length === 0)
    return <EmptyState size="page" icon="plane" title={t_.emptyTitle} body={t_.emptyBody} action={{ label: t_.addTrip, href: "/expenses/trips/new" }} />;

  const add = (
    <Link href="/expenses/trips/new" className={`inline-flex min-h-icon-button items-center text-label font-semibold whitespace-nowrap text-accent-fg ${focusRing}`}>
      {t_.addTrip}
    </Link>
  );
  const fact = (t: Trip) => facts[t.id] ?? { spentPence: 0, todayPence: 0, savedPence: null };
  const row = (t: Trip) => {
    const f = fact(t);
    const days = tripLength({ start: t.startDate, end: t.endDate });
    let detail: string;
    let amount: string;
    if (t.startDate > today) {
      const plan = t.budgetPence !== null ? t_.savedOfShort(fmt.moneyWhole(f.savedPence ?? 0), fmt.moneyWhole(t.budgetPence)) : t_.noBudget;
      detail = `${shortTripRange(t.startDate, t.endDate, locale)} · ${plan}`;
      amount = t_.inDays(daysBetween(today, t.startDate));
    } else if (t.endDate < today) {
      detail = [fmt.shortMonthYear(t.startDate.slice(0, 7)), t_.days(days), t_.aDay(fmt.moneyWhole(f.spentPence / days))].join(" · ");
      amount = fmt.money(f.spentPence);
    } else {
      detail = `${t_.dayOf(daysBetween(t.startDate, today) + 1, days)} · ${t_.spentLine(fmt.money(f.spentPence))}`;
      amount = t_.todayAmount(fmt.money(f.todayPence));
    }
    return <ListRow href={`/expenses/trips/${t.id}`} icon={<FlagCircle flag={t.flag ?? flagFor(t.name)} />} title={t.name} detail={detail} amount={amount} wrapDetail />;
  };

  const groups = [
    { label: t_.now, trips: now },
    { label: t_.comingUp, trips: coming },
    { label: t_.past, trips: past },
  ].filter((g) => g.trips.length > 0);

  return (
    <div className="flex flex-col gap-4">
      {groups.map((g, i) => (
        <Group key={g.label} label={g.label} trips={g.trips} add={i === 0 ? add : undefined} row={row} />
      ))}
      {averagePence !== null ? <p className="text-center text-caption text-muted">{t_.averageAll(fmt.moneyWhole(averagePence))}</p> : null}
    </div>
  );
}
