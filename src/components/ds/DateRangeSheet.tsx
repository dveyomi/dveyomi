"use client";

import { useState } from "react";
import { useI18n } from "@/i18n/client";
import { daysBetween, type IsoDate } from "@/lib/calc";
import { BottomSheet } from "./BottomSheet";
import { focusRing } from "./focus";
import { hitArea } from "./hitArea";
import { IconButton } from "./IconButton";

type Range = { start: IsoDate | null; end: IsoDate | null };

type Props = {
  title: string;
  open: boolean;
  onClose: () => void;
  start: IsoDate | null;
  end: IsoDate | null;
  /** Called on every tap: the first tap starts a range, the next one on or after it ends it. */
  onChange: (range: Range) => void;
  /** The month shown first ("2027-04"), when there's no start yet. */
  month: string;
};

function shiftMonth(ym: string, by: number): string {
  const [y, m] = ym.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1 + by, 1));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}`;
}

function daysIn(ym: string): IsoDate[] {
  const [y, m] = ym.split("-").map(Number);
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return Array.from({ length: count }, (_, i) => `${ym}-${String(i + 1).padStart(2, "0")}`);
}

const weekdayIndex = (d: IsoDate) => (new Date(`${d}T00:00:00Z`).getUTCDay() + 6) % 7;
const utc = (d: IsoDate) => new Date(`${d}T00:00:00Z`);

function weekdayLetters(locale: string): string[] {
  const f = new Intl.DateTimeFormat(locale, { weekday: "narrow", timeZone: "UTC" });
  return Array.from({ length: 7 }, (_, i) => f.format(Date.UTC(2026, 10, 30 + i)));
}

/** Where a range sits in the week's row: the band runs to the cell's edge unless the day ends it. */
function band(d: IsoDate, start: IsoDate, end: IsoDate): string {
  const first = d === start || weekdayIndex(d) === 0;
  const last = d === end || weekdayIndex(d) === 6;
  return `bg-accent-tint ${first ? "rounded-l-pill" : ""} ${last ? "rounded-r-pill" : ""}`;
}

/**
 * PK1r Date range sheet (H1-8): a trip's dates. Its title and Done, the month with ‹ ›, a Monday-first
 * grid; the first and last days filled in brand, the days between on a brand-tint band, and under it the
 * range and how many days.
 */
export function DateRangeSheet({ title, open, onClose, start, end, onChange, month }: Props) {
  const { m, locale } = useI18n();
  const [shown, setShown] = useState((start ?? month).slice(0, 7));
  const days = daysIn(shown);
  const blanks = weekdayIndex(days[0]);
  const long = new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
  const monthName = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(utc(`${shown}-01`));
  const short = (d: IsoDate, withMonth: boolean) =>
    new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", ...(withMonth ? { month: "short" } : {}), timeZone: "UTC" }).format(utc(d));

  function pick(d: IsoDate) {
    if (start === null || end !== null || d < start) onChange({ start: d, end: null });
    else onChange({ start, end: d });
  }

  const summary =
    start && end ? m.ds.rangeLength(`${short(start, start.slice(0, 7) !== end.slice(0, 7))} – ${short(end, true)}`, daysBetween(start, end) + 1) : start ? m.ds.pickEnd : null;

  return (
    <BottomSheet title={title} open={open} onClose={onClose} dismiss="done">
      <div className="flex items-center justify-between">
        <span className="text-heading font-semibold" aria-live="polite">
          {monthName}
        </span>
        <span className="-mr-3 flex">
          <IconButton icon="back" label={m.ds.previousMonth} onClick={() => setShown((s) => shiftMonth(s, -1))} />
          <IconButton icon="forward" label={m.ds.nextMonth} onClick={() => setShown((s) => shiftMonth(s, 1))} />
        </span>
      </div>
      <div className="grid grid-cols-7 text-center">
        {weekdayLetters(locale).map((d, i) => (
          <span key={i} aria-hidden="true" className="pb-1 text-micro font-semibold text-muted-2">
            {d}
          </span>
        ))}
      </div>
      <div data-days className="-mt-2 grid grid-cols-7 gap-y-1 text-center">
        {Array.from({ length: blanks }, (_, i) => (
          <span key={`b${i}`} data-blank />
        ))}
        {days.map((d) => {
          const isEnd = d === start || d === end;
          const inRange = start !== null && end !== null && d >= start && d <= end;
          return (
            <span key={d} data-in-range={inRange ? "" : undefined} className={inRange ? band(d, start!, end!) : undefined}>
              <button
                type="button"
                aria-pressed={isEnd}
                aria-label={long.format(utc(d))}
                onClick={() => pick(d)}
                className={`${hitArea} h-icon-button w-full rounded-pill text-row tabular-nums ${isEnd ? "bg-accent font-semibold text-accent-ink" : "text-text"} ${focusRing}`}
              >
                {Number(d.slice(8))}
              </button>
            </span>
          );
        })}
      </div>
      {summary ? <p className="text-center text-label text-muted">{summary}</p> : null}
    </BottomSheet>
  );
}
