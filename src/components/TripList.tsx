"use client";

import { useI18n } from "@/i18n/client";
import { Chip, FlagCircle, ListRow } from "@/components/ds";
import { daysBetween, flagFor, tripLength, type IsoDate } from "@/lib/calc";
import type { Trip } from "@/lib/data/trips";
import { tripSubtitle } from "./tripSubtitle";

/**
 * Trips as rows that open the trip, in Expenses' wide-screen Trips card (no board draws it; built from
 * H1-2's rows): the trip's flag (picked from its name when none was chosen), then "Day 10 of 43 · £312.40
 * spent" while it runs, "In 81 days" before it starts, and the dates with how long it was afterwards.
 * `spent` is optional (pence by trip id).
 */
export function TripList({ trips, today, label, spent }: { trips: Trip[]; today: IsoDate; label: string; spent?: Record<string, number> }) {
  const { m, locale, fmt } = useI18n();
  const t_ = m.trips;
  return (
    <ul aria-label={label}>
      {trips.map((t) => {
        const now = t.startDate <= today && today <= t.endDate;
        const days = tripLength({ start: t.startDate, end: t.endDate });
        const spentText = spent?.[t.id] ? t_.spentLine(fmt.money(spent[t.id])) : null;
        const detail = now
          ? [t_.dayOf(daysBetween(t.startDate, today) + 1, days), spentText].filter(Boolean).join(" · ")
          : [tripSubtitle(m, locale, t), spentText].filter(Boolean).join(" · ");
        const end = now ? (
          <Chip size="read" tone="positive">
            {t_.now}
          </Chip>
        ) : t.startDate > today ? (
          t_.inDays(daysBetween(today, t.startDate))
        ) : (
          t_.days(days)
        );
        return (
          <li key={t.id}>
            <ListRow href={`/expenses/trips/${t.id}`} icon={<FlagCircle flag={t.flag ?? flagFor(t.name)} />} title={t.name} detail={detail} value={end} wrapDetail />
          </li>
        );
      })}
    </ul>
  );
}
