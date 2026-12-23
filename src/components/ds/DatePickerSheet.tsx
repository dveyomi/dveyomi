"use client";

import { useState } from "react";
import { useI18n } from "@/i18n/client";
import { addDays, type IsoDate } from "@/lib/calc";
import { BottomSheet } from "./BottomSheet";
import { Button } from "./Button";
import { focusRing } from "./focus";
import { hitArea } from "./hitArea";
import { IconButton } from "./IconButton";

type Props = {
  title: string;
  open: boolean;
  onClose: () => void;
  /** Today in the user's time zone: the ringed day and the Today / Yesterday quick picks. */
  today: IsoDate;
  value: IsoDate;
  /** Called on every pick; Done closes. */
  onChange: (date: IsoDate) => void;
  min?: IsoDate;
  /** Done confirms the date (E7 Pause); without it Done just closes. Escape and the scrim always only close. */
  onDone?: () => void;
  max?: IsoDate;
};

const monthOf = (d: IsoDate) => d.slice(0, 7);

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

/** 0 for Monday … 6 for Sunday. */
const weekdayIndex = (d: IsoDate) => (new Date(`${d}T00:00:00Z`).getUTCDay() + 6) % 7;

/** "M T W T F S S" (zh-TW: 一 二 三 …), Monday first. 2026-11-30 is a Monday. */
function weekdayLetters(locale: string): string[] {
  const f = new Intl.DateTimeFormat(locale, { weekday: "narrow", timeZone: "UTC" });
  return Array.from({ length: 7 }, (_, i) => f.format(Date.UTC(2026, 10, 30 + i)));
}

function dayName(locale: string, d: IsoDate): string {
  return new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));
}

/**
 * PK1 Date picker sheet: every Date, Next payday and Next payment row opens it; there are no browser date
 * boxes (R73). Today and Yesterday as quick picks, a month grid (Monday first), today ringed and the
 * picked day filled, then Done.
 */
export function DatePickerSheet({ title, open, onClose, today, value, onChange, min, max, onDone }: Props) {
  const { m, fmt, locale } = useI18n();
  const [shown, setShown] = useState(monthOf(value));
  // A new value from outside (the sheet reopened on another date) shows its month.
  const [seen, setSeen] = useState(value);
  if (seen !== value) {
    setSeen(value);
    setShown(monthOf(value));
  }
  const allowed = (d: IsoDate) => (min === undefined || d >= min) && (max === undefined || d <= max);
  const yesterday = addDays(today, -1);
  const days = daysIn(shown);
  const blanks = weekdayIndex(days[0]);
  const canBack = min === undefined || shiftMonth(shown, -1) >= monthOf(min);
  const canForward = max === undefined || shiftMonth(shown, 1) <= monthOf(max);

  const pick = (d: IsoDate) => onChange(d);

  return (
    <BottomSheet
      title={title}
      open={open}
      onClose={onClose}
      dismiss="none"
      aside={<span className="shrink-0 text-row font-semibold whitespace-nowrap text-accent-tint-ink tabular-nums">{fmt.dateLabel(value, today)}</span>}
    >
      <div className="flex gap-2">
        {(
          [
            [m.dates.today, today],
            [m.dates.yesterday, yesterday],
          ] as const
        ).map(([label, d]) =>
          allowed(d) ? (
            <button
              key={d}
              type="button"
              aria-pressed={value === d}
              onClick={() => pick(d)}
              className={`${hitArea} h-pill rounded-pill px-3.5 text-label ${
                value === d ? "border border-accent-selected bg-accent-tint font-semibold text-accent-tint-ink" : "border border-border-control bg-card text-text"
              } ${focusRing}`}
            >
              {label}
            </button>
          ) : null,
        )}
      </div>
      <div className="flex items-center justify-between">
        <IconButton icon="back" label={m.ds.previousMonth} onClick={() => setShown((s) => shiftMonth(s, -1))} disabled={!canBack} />
        <span className="text-heading font-semibold" aria-live="polite">
          {fmt.monthYear(shown)}
        </span>
        <IconButton icon="forward" label={m.ds.nextMonth} onClick={() => setShown((s) => shiftMonth(s, 1))} disabled={!canForward} />
      </div>
      <div className="grid grid-cols-7 gap-1 text-center">
        {weekdayLetters(locale).map((d, i) => (
          <span key={i} aria-hidden="true" className="pb-1 text-micro font-semibold text-muted-2">
            {d}
          </span>
        ))}
      </div>
      <div data-days className="-mt-2 grid grid-cols-7 gap-1 text-center">
        {Array.from({ length: blanks }, (_, i) => (
          <span key={`b${i}`} data-blank />
        ))}
        {days.map((d) => {
          const picked = d === value;
          const isToday = d === today;
          const ok = allowed(d);
          return (
            <button
              key={d}
              type="button"
              disabled={!ok}
              aria-pressed={picked}
              aria-current={isToday ? "date" : undefined}
              aria-label={dayName(locale, d)}
              onClick={() => pick(d)}
              className={`${hitArea} h-icon-button rounded-pill text-row tabular-nums ${
                picked
                  ? "bg-accent font-semibold text-accent-ink"
                  : isToday
                    ? "border-selected border-accent-selected font-semibold text-text"
                    : d > today
                      ? "text-muted-2"
                      : "text-text"
              } disabled:text-muted-2 disabled:opacity-50 ${focusRing}`}
            >
              {Number(d.slice(8))}
            </button>
          );
        })}
      </div>
      {max === undefined || max > today ? <p className="text-caption text-muted">{m.ds.planHint}</p> : null}
      <Button size="bottom" variant="primary" onClick={onDone ?? onClose}>
        {m.common.done}
      </Button>
    </BottomSheet>
  );
}
