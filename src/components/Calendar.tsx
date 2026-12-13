"use client";

import { useI18n } from "@/i18n/client";
import type { Format } from "@/i18n/format";
import type { Messages } from "@/i18n/messages";
import { focusRing } from "@/components/ui/focus";
import { calendarWeeks, type IsoDate, type Period } from "@/lib/calc";


type CalendarProps = {
  /** The month or budget period shown. */
  period: Period;
  today: IsoDate;
  /** Each day's total (fund-paid included), from calc's totalsByDay. */
  dayTotals: Map<IsoDate, number>;
  /** How many expenses each day has, for the spoken label. */
  dayCounts: Map<IsoDate, number>;
  onSelect: (day: IsoDate) => void;
  /** The day whose expenses show under the calendar, if any. */
  selected?: IsoDate | null;
};

function dayLabel(m: Messages, fmt: Format, day: IsoDate, total: number | undefined, count: number): string {
  if (!total && !count) return m.calendar.noExpenses(fmt.weekdayDate(day));
  return m.calendar.spent(fmt.weekdayDate(day), fmt.money(total ?? 0), count);
}

/**
 * The spending calendar (§5.6, Amount mode): a Monday-first grid of rounded
 * day tiles, each with its date and that day's total (blank with none), a
 * ring on today. Tapping a day shows its expenses under the calendar; it stays
 * pressed until tapped again.
 */
export function Calendar({ period, today, dayTotals, dayCounts, onSelect, selected = null }: CalendarProps) {
  const { fmt, m } = useI18n();
  const weeks = calendarWeeks(period);
  return (
    <div className="flex flex-col gap-1 px-1 md:gap-2 md:px-0">
      <div aria-hidden="true" className="grid grid-cols-7 gap-1 md:gap-2">
        {m.calendar.weekdaysShort.map((short, i) => (
          <span key={m.calendar.weekdaysFull[i]} className="pb-0.5 text-center text-micro font-medium text-muted md:text-left md:px-2">
            <span className="md:hidden">{short}</span>
            <span className="hidden md:inline">{m.calendar.weekdaysLong[i]}</span>
          </span>
        ))}
      </div>
      {weeks.map((week) => (
        <div key={week.find(Boolean)} className="grid grid-cols-7 gap-1 md:gap-2">
          {week.map((day, i) => {
            if (!day) return <span key={`blank-${i}`} aria-hidden="true" />;
            const total = dayTotals.get(day);
            const count = dayCounts.get(day) ?? 0;
            const isToday = day === today;
            const future = day > today;
            const isSelected = day === selected;
            return (
              <button
                key={day}
                type="button"
                aria-label={dayLabel(m, fmt, day, total, count)}
                aria-current={isToday ? "date" : undefined}
                aria-pressed={isSelected}
                onClick={() => onSelect(day)}
                className={`flex h-12 min-w-0 flex-col items-center justify-start gap-px rounded-field px-0 pt-1.25 transition-colors md:h-20 md:items-start md:px-2.5 md:py-2 ${focusRing} ${
                  isSelected
                    ? "bg-text"
                    : isToday
                      ? "border-2 border-accent-fg bg-accent-tint"
                      : "bg-bg hover:bg-card-raised"
                }`}
              >
                <span
                  className={`text-caption font-semibold ${isSelected ? "text-card" : isToday ? "text-accent-fg" : future ? "text-muted/60" : "text-text"}`}
                >
                  {Number(day.slice(8))}
                </span>
                {total ? (
                  <span className={`max-w-full truncate text-nano font-medium tabular-nums md:text-caption ${isSelected ? "text-accent-inverse" : "text-text"}`}>
                    <span data-amount="phone" className="md:hidden">
                      {total < 100_000 ? fmt.moneyWhole(total) : fmt.moneyShort(total)}
                    </span>
                    <span className="hidden md:inline">{total < (fmt.currency === "GBP" ? 100_000 : 10_000_000) ? fmt.money(total) : fmt.moneyShort(total)}</span>
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
