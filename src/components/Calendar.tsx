"use client";

import { CalendarDay } from "@/components/ds";
import { useI18n } from "@/i18n/client";
import type { Format } from "@/i18n/format";
import type { Messages } from "@/i18n/messages";
import { calendarWeeks, dayBars, type IsoDate, type Period } from "@/lib/calc";

type CalendarProps = {
  /** The month or budget period shown. */
  period: Period;
  today: IsoDate;
  /** Each day's total (fund-paid included), from calc's totalsByDay. */
  dayTotals: Map<IsoDate, number>;
  /** How many expenses each day has, for the spoken label. */
  dayCounts: Map<IsoDate, number>;
  onSelect: (day: IsoDate) => void;
  /** The day whose list shows under the calendar, if any. */
  selected?: IsoDate | null;
  /** Recurring payments still due on days ahead, from calc's dueByDay. */
  due?: Map<IsoDate, number>;
  /** Days with a recurring expense that was added automatically and not checked yet. */
  unchecked?: ReadonlySet<IsoDate>;
  /** Days inside a trip, with the trip's name. */
  tripDays?: ReadonlyMap<IsoDate, string>;
};

function dayLabel(m: Messages, fmt: Format, day: IsoDate, total: number | undefined, count: number, due: number | undefined, unchecked: boolean): string {
  const date = fmt.weekdayDate(day);
  if (due && !total) return m.calendar.due(date, fmt.money(due));
  if (unchecked) return m.calendar.unchecked(date, fmt.money(total ?? 0));
  if (total && total < 0) return m.calendar.refund(date, fmt.money(-total));
  if (!total && !count) return m.calendar.noExpenses(date);
  return m.calendar.spent(date, fmt.money(total ?? 0), count);
}

/** A tile's amount: whole pounds, shortened from £1,000 (£1.2k, B4). */
function short(fmt: Format, pence: number): string {
  return pence < 100_000 ? fmt.moneyWhole(pence) : fmt.moneyShort(pence);
}

/**
 * The spending calendar (B1, B4): a Monday-first grid of ds CalendarDay tiles with the weekday letters
 * above. Past days show their whole-pound total and a bar scaled to a normal day (calc's dayBars),
 * money back as +£20, an unchecked recurring payment as ! £35; days ahead show what is due in a dashed
 * chip; trip days are striped with a plane. Tapping a day shows its list under the calendar.
 */
export function Calendar({ period, today, dayTotals, dayCounts, onSelect, selected = null, due, unchecked, tripDays }: CalendarProps) {
  const { fmt, m } = useI18n();
  const weeks = calendarWeeks(period);
  const spent = new Map([...dayTotals].filter(([d]) => d <= today && d >= period.start && d <= period.end));
  const bars = dayBars(spent);
  const firstOfMonthLabel = (day: IsoDate) => (day.endsWith("-01") && day !== period.start ? fmt.dayMonth(day) : String(Number(day.slice(8))));
  return (
    <div className="flex flex-col gap-1">
      <div aria-hidden="true" className="grid grid-cols-7 gap-1">
        {m.calendar.weekdaysShort.map((short, i) => (
          <span key={m.calendar.weekdaysFull[i]} className="pb-0.5 text-center text-micro font-medium text-muted">
            {short}
          </span>
        ))}
      </div>
      {weeks.map((week) => (
        <div key={week.find(Boolean)} className="grid grid-cols-7 gap-1">
          {week.map((day, i) => {
            if (!day) return <span key={`blank-${i}`} aria-hidden="true" />;
            const total = dayTotals.get(day);
            const count = dayCounts.get(day) ?? 0;
            const future = day > today;
            const dueHere = future && !total ? due?.get(day) : undefined;
            const flagged = unchecked?.has(day) ?? false;
            const trip = tripDays?.get(day);
            const label = dayLabel(m, fmt, day, total, count, dueHere, flagged);
            const amount = total
              ? total < 0
                ? { text: `+${short(fmt, -total)}`, tone: "refund" as const }
                : flagged
                  ? { text: `! ${short(fmt, total)}`, tone: "unchecked" as const }
                  : { text: short(fmt, total), tone: "spent" as const }
              : dueHere
                ? { text: short(fmt, dueHere), tone: "due" as const }
                : undefined;
            return (
              <CalendarDay
                key={day}
                label={trip ? `${label} · ${m.calendar.tripDay(trip)}` : label}
                day={firstOfMonthLabel(day)}
                state={day === today ? "today" : future ? "future" : "past"}
                selected={day === selected}
                amount={amount}
                bar={bars.get(day)}
                trip={trip !== undefined}
                onClick={() => onSelect(day)}
              />
            );
          })}
        </div>
      ))}
    </div>
  );
}
