"use client";

import { useState } from "react";
import { useI18n } from "@/i18n/client";
import { BottomSheet, Button, focusRing } from "@/components/ds";
import { addDays, chartBuckets, daysBetween, type IsoDate } from "@/lib/calc";

type Day = { date: IsoDate; pence: number };
type Size = "day" | "week" | "month";
type Bucket = { key: string; first: IsoDate; last: IsoDate; total: number; days: number; future: boolean };

/** Monday of the week `d` is in. */
function weekOf(d: IsoDate): string {
  const t = new Date(`${d}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() - ((t.getUTCDay() + 6) % 7));
  return t.toISOString().slice(0, 10);
}

const keyFor = (size: Size, d: IsoDate) => (size === "day" ? d : size === "week" ? weekOf(d) : d.slice(0, 7));

/** Every day from `start` to `end`, nothing logged as £0, grouped into buckets; days after `today` are still to come. */
function bucketsOf(size: Size, start: IsoDate, end: IsoDate, byDate: Map<IsoDate, number>, today?: IsoDate): Bucket[] {
  const out: Bucket[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) {
    const key = keyFor(size, d);
    const pence = byDate.get(d) ?? 0;
    const future = today !== undefined && d > today;
    const last = out[out.length - 1];
    if (last?.key === key) {
      last.total += pence;
      last.days += future ? 0 : 1;
      last.last = d;
    } else out.push({ key, first: d, last: d, total: pence, days: future ? 0 : 1, future });
  }
  // A bucket with any day so far is not still to come.
  return out.map((b) => ({ ...b, future: b.days === 0 }));
}

/** A bar's height: its average a day (so short first and last weeks aren't small). */
const perDay = (b: Bucket) => (b.days > 0 ? b.total / b.days : 0);

type BarsProps = { buckets: Bucket[]; highlight: Bucket | null; label: string; onPick?: (b: Bucket) => void; pickLabel?: (b: Bucket) => string };

function Bars({ buckets, highlight, label, onPick, pickLabel }: BarsProps) {
  const { fmt } = useI18n();
  const shown = buckets.filter((b) => !b.future);
  const average = shown.length > 0 ? shown.reduce((s, b) => s + perDay(b), 0) / shown.length : 0;
  // The scale stops at about 3× the average, so one big day doesn't squash the rest (H5-6).
  const cap = Math.max(1, average * 3);
  const tallest = Math.min(cap, Math.max(0, ...shown.map(perDay)));
  const fixed = buckets.length <= 3;
  // Bar tops: 4, or 2 once bars are under 12 wide on a phone (26 or more), so thin bars never turn into domes.
  const corner = buckets.length >= THIN_BARS ? "rounded-t-bar-thin" : "rounded-t-bar";
  // A capped bar's amount sits above it: room for it inside the chart, so it never leaves the card.
  const capped = shown.some((b) => perDay(b) > cap);
  return (
    <div
      role="img"
      aria-label={label}
      data-fixed={fixed ? "" : undefined}
      className={`flex h-24 items-end ${capped ? "pt-4" : ""} ${fixed ? "justify-center gap-3" : "gap-0.5"}`}
    >
      {buckets.map((b) => {
        const over = !b.future && perDay(b) > cap;
        const ratio = tallest > 0 ? Math.min(perDay(b), cap) / tallest : 0;
        const look = b.future ? "border border-dashed border-border-field" : b === highlight ? "bg-accent" : "bg-accent-banner-border";
        const bar = (
          <span
            data-bar
            data-drawn={b.future ? undefined : "trip-day-bar"}
            data-highlight={b === highlight ? "" : undefined}
            data-future={b.future ? "" : undefined}
            data-break={over ? "" : undefined}
            className={`relative block w-full ${corner} ${look}`}
            // Nothing spent keeps a stub, so it reads as £0 rather than missing; days to come are full-height outlines.
            style={{ height: b.future ? "100%" : `${Math.max(4, ratio * 100)}%` }}
          >
            {over ? <span aria-hidden="true" className="absolute inset-x-0 top-2 h-0.5 bg-card" /> : null}
          </span>
        );
        // The capped bar's amount sits over it, outside the bar itself (the chart keeps room for it).
        const amount = over ? <span className="-mb-0.5 text-micro font-semibold whitespace-nowrap tabular-nums">{fmt.moneyWhole(b.total)}</span> : null;
        const width = fixed ? "w-10" : "min-w-0 flex-1";
        return onPick && !b.future ? (
          <button key={b.key} type="button" onClick={() => onPick(b)} aria-label={pickLabel?.(b)} className={`flex h-full flex-col items-center justify-end ${width} ${focusRing}`}>
            {amount}
            {bar}
          </button>
        ) : (
          <span key={b.key} className={`flex h-full flex-col items-center justify-end ${width}`}>
            {amount}
            {bar}
          </span>
        );
      })}
    </div>
  );
}

/**
 * A trip's spending as bars (design-system-rules §3): a bar a day up to 6 weeks, a week up to 4 months,
 * else a month; a week or month bar is the average a day in it. Every day so far is drawn: nothing
 * spent is a stub, and days still to come aren't drawn. While the trip runs, today's bar is picked out; once it
 * has ended, the biggest is, with its "Biggest …" line. The scale stops at about 3× the average (a taller
 * bar gets a break and its amount). Trips of 1 to 3 days keep fixed-width bars, centred. Tapping a week or
 * month opens its days or weeks (H5-2).
 */
/** From this many bars, each is under 12 wide in a phone's 326-wide chart (28 Dec). */
const THIN_BARS = 26;

export function TripDayChart({ start, end, days, today, expensesHref }: { start: IsoDate; end: IsoDate; days: Day[]; today?: IsoDate; expensesHref?: string }) {
  const { m, fmt, locale } = useI18n();
  const t_ = m.trips;
  const size = chartBuckets(start, end);
  const byDate = new Map(days.map((d) => [d.date, d.pence]));
  const running = Boolean(today && today >= start && today <= end);
  // While it runs, only the days so far: days still to come would squeeze the real ones into part of the card.
  const buckets = bucketsOf(size, start, end, byDate, running ? today : undefined).filter((b) => !b.future);
  const biggest = buckets.reduce<Bucket | null>((best, b) => (b.total > (best?.total ?? 0) ? b : best), null);
  const highlight = running && today ? (buckets.find((b) => b.key === keyFor(size, today)) ?? null) : biggest;
  const [open, setOpen] = useState<Bucket | null>(null);
  const title = size === "day" ? t_.chartDay : size === "week" ? t_.chartWeek : t_.chartMonth;
  const monthName = (ym: string) => new Intl.DateTimeFormat(locale, { month: "long", timeZone: "UTC" }).format(new Date(`${ym}-01T00:00:00Z`));
  const range = (b: Bucket) => `${fmt.dayMonth(b.first)} – ${fmt.dayMonth(b.last)}`;
  const label = (b: Bucket) => (size === "month" ? fmt.month(b.key) : fmt.dayMonth(b.first));
  const short = buckets.length <= 3;
  // Up to 2 weeks of days: each bar's day of the month under it. Longer: the start, middle and end.
  const perBar = size === "day" && buckets.length <= 14;
  const ends = buckets.length > 2 ? [buckets[0], buckets[Math.floor(buckets.length / 2)], buckets[buckets.length - 1]] : buckets;
  const total = daysBetween(start, end) + 1;
  const weekday = (d: IsoDate) => new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));

  // The sheet for a tapped week (its days) or month (its weeks).
  const inner = open ? bucketsOf(size === "week" ? "day" : "week", open.first, open.last, byDate) : [];
  const innerBiggest = inner.reduce<Bucket | null>((best, b) => (b.total > (best?.total ?? 0) ? b : best), null);

  return (
    <div className="flex flex-col gap-2">
      <Bars
        buckets={buckets}
        highlight={highlight}
        label={t_.chartLabel(title, total)}
        onPick={size === "day" ? undefined : setOpen}
        pickLabel={(b) => `${size === "week" ? range(b) : monthName(b.key)}, ${fmt.money(b.total)}`}
      />
      {perBar ? (
        <div aria-hidden data-labels className={`flex text-micro text-muted ${short ? "justify-center gap-3" : "gap-0.5"}`}>
          {buckets.map((b) => (
            <span key={b.key} className={`${short ? "w-10" : "min-w-0 flex-1"} text-center whitespace-nowrap`}>
              {short ? weekday(b.first) : Number(b.first.slice(8))}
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
              ? t_.biggestWeek(range(biggest), fmt.money(biggest.total))
              : t_.biggestMonth(monthName(biggest.key), fmt.money(biggest.total))}
        </p>
      ) : null}
      <BottomSheet open={open !== null} onClose={() => setOpen(null)} title={open ? (size === "week" ? range(open) : monthName(open.key)) : ""} dismiss="done">
        {open ? (
          <div className="flex flex-col gap-3">
            <div className="flex justify-between gap-3">
              <span className="flex flex-col">
                <span className="text-caption text-muted">{size === "week" ? t_.spentThisWeek : t_.spentThisMonth}</span>
                <span className="text-title font-semibold tabular-nums">{fmt.money(open.total)}</span>
              </span>
              <span className="flex flex-col text-right">
                <span className="text-caption text-muted">{t_.aDayLabel}</span>
                <span className="text-title font-semibold tabular-nums">{fmt.money(Math.round(perDay(open)))}</span>
              </span>
            </div>
            <Bars buckets={inner} highlight={innerBiggest} label={t_.chartLabel(size === "week" ? t_.chartDay : t_.chartWeek, open.days)} />
            <div aria-hidden className="flex gap-0.5 text-micro text-muted">
              {inner.map((b) => (
                <span key={b.key} className="min-w-0 flex-1 text-center">
                  {size === "week" ? weekday(b.first) : fmt.dayMonth(b.first)}
                </span>
              ))}
            </div>
            {innerBiggest ? (
              <p className="text-caption text-muted">
                {size === "week" ? t_.biggestDay(fmt.shortDate(innerBiggest.first), fmt.money(innerBiggest.total)) : t_.biggestWeekIn(range(innerBiggest), fmt.money(innerBiggest.total))}
              </p>
            ) : null}
            {expensesHref ? (
              <Button size="bottom" variant="tonal" href={expensesHref}>
                {size === "week" ? t_.seeWeek : t_.seeMonth}
              </Button>
            ) : null}
          </div>
        ) : null}
      </BottomSheet>
    </div>
  );
}
