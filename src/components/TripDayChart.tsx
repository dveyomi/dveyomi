"use client";

import { useI18n } from "@/i18n/client";
import { addDays, chartBuckets, daysBetween, type IsoDate } from "@/lib/calc";

type Day = { date: IsoDate; pence: number };
type Bucket = { key: string; first: IsoDate; total: number; days: number };

/** Monday of the week `d` is in. */
function weekOf(d: IsoDate): string {
  const t = new Date(`${d}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() - ((t.getUTCDay() + 6) % 7));
  return t.toISOString().slice(0, 10);
}

/**
 * A trip's spending as bars (design rule "Each day" chart): a bar a day up to 6 weeks, a week up
 * to 4 months, else a month. A week or month bar is the average a day in it, so a short first or
 * last one isn't drawn small. Days outside the trip's dates (added by hand) are left out, and
 * while the trip runs the chart stops at today, with today's bar highlighted. Once it has ended, the
 * biggest bar is highlighted and named under the chart.
 */
export function TripDayChart({ start, end, days, today }: { start: IsoDate; end: IsoDate; days: Day[]; today?: IsoDate }) {
  const { m, fmt } = useI18n();
  const t_ = m.trips;
  const size = chartBuckets(start, end);
  const keyOf = (d: IsoDate) => (size === "day" ? d : size === "week" ? weekOf(d) : d.slice(0, 7));
  // Every day of the trip so far (to today while it runs), with nothing logged as £0.
  const until = today && today < end ? (today < start ? start : today) : end;
  const byDate = new Map(days.map((d) => [d.date, d.pence]));
  const all: Day[] = [];
  for (let d = start; d <= until; d = addDays(d, 1)) all.push({ date: d, pence: byDate.get(d) ?? 0 });
  const buckets: Bucket[] = [];
  for (const d of all) {
    const key = keyOf(d.date);
    const last = buckets[buckets.length - 1];
    if (last?.key === key) {
      last.total += d.pence;
      last.days += 1;
    } else buckets.push({ key, first: d.date, total: d.pence, days: 1 });
  }
  const height = (b: Bucket) => b.total / b.days;
  const tallest = Math.max(0, ...buckets.map(height));
  const biggest = buckets.reduce<Bucket | null>((best, b) => (b.total > (best?.total ?? 0) ? b : best), null);
  // While the trip runs, today's bar is the one picked out, and "Biggest" waits until it ends.
  const running = Boolean(today && today >= start && today <= end);
  const highlight = running && today ? buckets.find((b) => b.key === keyOf(today)) ?? null : biggest;
  const title = size === "day" ? t_.chartDay : size === "week" ? t_.chartWeek : t_.chartMonth;
  const label = (b: Bucket) => (size === "month" ? fmt.monthYear(b.key) : fmt.dayMonth(b.first));
  // Up to 2 weeks of days: each bar's day of the month under it. Longer: the start, middle and end.
  const perBar = size === "day" && buckets.length <= 14;
  const ends = buckets.length > 2 ? [buckets[0], buckets[Math.floor(buckets.length / 2)], buckets[buckets.length - 1]] : buckets;
  const total = daysBetween(start, end) + 1;

  return (
    <div className="flex flex-col gap-2">
      <div role="img" aria-label={t_.chartLabel(title, total)} className="flex h-24 items-end gap-0.5">
        {buckets.map((b) => (
          <div
            key={b.key}
            data-bar
            data-highlight={b === highlight ? "" : undefined}
            className={`min-w-0 flex-1 rounded-t-sm ${b === highlight ? "bg-accent" : "bg-accent-tint"}`}
            // A day with nothing spent keeps a stub, so it reads as £0 rather than missing.
            style={{ height: tallest > 0 ? `${Math.max(4, (height(b) / tallest) * 100)}%` : "4%" }}
          />
        ))}
      </div>
      {perBar ? (
        <div aria-hidden data-labels className="flex gap-0.5 text-micro text-muted">
          {buckets.map((b) => (
            <span key={b.key} className="min-w-0 flex-1 text-center">
              {Number(b.first.slice(8))}
            </span>
          ))}
        </div>
      ) : (
        <div aria-hidden data-labels className="flex justify-between gap-2 text-micro whitespace-nowrap text-muted">
          {ends.map((b) => (
            <span key={b.key}>{label(b)}</span>
          ))}
        </div>
      )}
      {biggest && !running ? (
        <p className="text-caption text-muted">
          {size === "day"
            ? t_.biggestDay(fmt.shortDate(biggest.first), fmt.money(biggest.total))
            : size === "week"
              ? t_.biggestWeek(fmt.dayMonth(biggest.first), fmt.money(biggest.total))
              : t_.biggestMonth(label(biggest), fmt.money(biggest.total))}
        </p>
      ) : null}
    </div>
  );
}
