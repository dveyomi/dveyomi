"use client";

import Link from "next/link";
import { useI18n } from "@/i18n/client";
import { ButtonLink, Card, EmptyState, ListRow } from "@/components/ui";
import { focusRing } from "@/components/ui/focus";
import { daysBetween, flagFor, shortTripRange, tripLength, type IsoDate } from "@/lib/calc";
import type { Trip } from "@/lib/data/trips";
import { TripFlag } from "./TripPlanParts";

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

/**
 * The Trips list (boards J02, J03): Now, Coming up and Past, each a card of rows that open the
 * trip, with Add a trip beside the first heading and the average a day underneath. With no trips,
 * one centred empty state.
 */
export function TripsOverview({ today, now, coming, past, facts, averagePence }: TripsOverviewProps) {
  const { m, fmt, locale } = useI18n();
  const t_ = m.trips;
  const add = (
    <Link href="/expenses/trips/new" className={`inline-flex min-h-11 items-center text-body font-semibold whitespace-nowrap text-accent-fg ${focusRing}`}>
      {t_.addTrip}
    </Link>
  );

  if (now.length + coming.length + past.length === 0)
    return (
      <Card>
        <EmptyState
          icon="plane"
          title={t_.emptyTitle}
          body={t_.emptyBody}
          action={
            <ButtonLink href="/expenses/trips/new" variant="primary" icon="plus">
              {t_.addTrip}
            </ButtonLink>
          }
        />
      </Card>
    );

  const fact = (t: Trip) => facts[t.id] ?? { spentPence: 0, todayPence: 0, savedPence: null };
  const row = (t: Trip) => {
    const f = fact(t);
    const days = tripLength({ start: t.startDate, end: t.endDate });
    let subtitle: string;
    let trailing: string;
    if (t.startDate > today) {
      const plan = t.budgetPence !== null ? t_.savedOfShort(fmt.moneyWhole(f.savedPence ?? 0), fmt.moneyWhole(t.budgetPence)) : t_.noBudget;
      subtitle = `${shortTripRange(t.startDate, t.endDate, locale)} · ${plan}`;
      trailing = t_.inDays(daysBetween(today, t.startDate));
    } else if (t.endDate < today) {
      subtitle = [fmt.monthYear(t.startDate.slice(0, 7)), t_.days(days), t_.aDay(fmt.moneyWhole(f.spentPence / days))].join(" · ");
      trailing = fmt.money(f.spentPence);
    } else {
      subtitle = `${t_.dayOf(daysBetween(t.startDate, today) + 1, days)} · ${t_.spentLine(fmt.money(f.spentPence))}`;
      trailing = t_.todayAmount(fmt.money(f.todayPence));
    }
    return (
      <li key={t.id}>
        <ListRow
          href={`/expenses/trips/${t.id}`}
          lead={<TripFlag flag={t.flag ?? flagFor(t.name)} />}
          title={t.name}
          subtitle={subtitle}
          chevron={false}
          trailing={<span className="font-semibold whitespace-nowrap">{trailing}</span>}
        />
      </li>
    );
  };

  const groups = [
    { label: t_.now, trips: now },
    { label: t_.comingUp, trips: coming },
    { label: t_.past, trips: past },
  ].filter((g) => g.trips.length > 0);

  return (
    <div className="flex flex-col gap-4">
      {groups.map((g, i) => (
        <section key={g.label} className="flex flex-col gap-2">
          <div className="flex min-h-11 items-center justify-between gap-3 px-1">
            <h2 className="text-body font-semibold text-text">{g.label}</h2>
            {i === 0 ? add : null}
          </div>
          <Card className="overflow-hidden px-2 py-0">
            <ul aria-label={g.label} className="flex flex-col divide-y divide-border">
              {g.trips.map(row)}
            </ul>
          </Card>
        </section>
      ))}
      {averagePence !== null ? <p className="text-center text-caption text-muted">{t_.averageAll(fmt.moneyWhole(averagePence))}</p> : null}
    </div>
  );
}
