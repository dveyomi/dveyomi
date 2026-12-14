"use client";

import { useI18n } from "@/i18n/client";
import { Badge, ListRow } from "@/components/ui";
import { daysBetween, flagFor, tripLength, type IsoDate } from "@/lib/calc";
import type { Trip } from "@/lib/data/trips";
import { TripFlag } from "./TripPlanParts";
import { tripSubtitle } from "./tripSubtitle";

/**
 * Trips as rows that open the trip (board J03): the trip's flag (picked from its name when none
 * was chosen), then "Day 10 of 43 · £312.40 spent" while it runs, "In 81 days" before it starts,
 * and the dates with how long it was afterwards. `spent` is optional (pence by trip id).
 */
export function TripList({ trips, today, label, spent }: { trips: Trip[]; today: IsoDate; label: string; spent?: Record<string, number> }) {
  const { m, locale, fmt } = useI18n();
  const t_ = m.trips;
  return (
    <ul aria-label={label} className="flex flex-col divide-y divide-border">
      {trips.map((t) => {
        const now = t.startDate <= today && today <= t.endDate;
        const days = tripLength({ start: t.startDate, end: t.endDate });
        const spentText = spent?.[t.id] ? t_.spentLine(fmt.money(spent[t.id])) : null;
        const subtitle = now
          ? [t_.dayOf(daysBetween(t.startDate, today) + 1, days), spentText].filter(Boolean).join(" · ")
          : [tripSubtitle(m, locale, t), spentText].filter(Boolean).join(" · ");
        const trailing = now ? (
          <Badge tone="positive">{t_.now}</Badge>
        ) : t.startDate > today ? (
          <span className="text-caption text-muted">{t_.inDays(daysBetween(today, t.startDate))}</span>
        ) : (
          <span className="text-caption text-muted">{t_.days(days)}</span>
        );
        return (
          <li key={t.id}>
            <ListRow
              href={`/expenses/trips/${t.id}`}
              lead={<TripFlag flag={t.flag ?? flagFor(t.name)} />}
              title={t.name}
              subtitle={subtitle}
              trailing={trailing}
            />
          </li>
        );
      })}
    </ul>
  );
}
