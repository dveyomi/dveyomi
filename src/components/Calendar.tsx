"use client";

import { useI18n } from "@/i18n/client";
import type { Format } from "@/i18n/format";
import type { Messages } from "@/i18n/messages";
import { focusRing } from "@/components/ui/focus";
import { calendarWeeks, type IsoDate, type Period } from "@/lib/calc";
import { hasMinorUnit } from "@/lib/locale";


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
  /** Recurring payments still due on days ahead, from calc's dueByDay. */
  due?: Map<IsoDate, number>;
  /** Days with a recurring expense that was added automatically and not checked yet. */
  unchecked?: ReadonlySet<IsoDate>;
  /** Days inside a trip, with the trip's name: each gets a small plane. */
  tripDays?: ReadonlyMap<IsoDate, string>;
};

function dayLabel(
  m: Messages,
  fmt: Format,
  day: IsoDate,
  total: number | undefined,
  count: number,
  due: number | undefined,
  unchecked: boolean,
): string {
  const date = fmt.weekdayDate(day);
  if (due && !total) return m.calendar.due(date, fmt.money(due));
  if (unchecked) return m.calendar.unchecked(date, fmt.money(total ?? 0));
  if (total && total < 0) return m.calendar.refund(date, fmt.money(-total));
  if (!total && !count) return m.calendar.noExpenses(date);
  return m.calendar.spent(fmt.weekdayDate(day), fmt.money(total ?? 0), count);
}

/**
 * The spending calendar (§5.6, Amount mode): a Monday-first grid of rounded
 * day tiles, each with its date and that day's total (blank with none), a
 * ring on today. Tapping a day shows its expenses under the calendar; it stays
 * pressed until tapped again.
 */
/** A day's amount: whole pounds on a phone, shortened from £1,000; money back shows as +£20. */
function Amount({ fmt, pence }: { fmt: Format; pence: number }) {
  const abs = Math.abs(pence);
  const sign = pence < 0 ? "+" : "";
  return (
    <>
      <span data-amount="phone" className="md:hidden">
        {sign}
        {abs < 100_000 ? fmt.moneyWhole(abs) : fmt.moneyShort(abs)}
      </span>
      <span className="hidden md:inline">
        {sign}
        {abs < (hasMinorUnit(fmt.currency) ? 100_000 : 10_000_000) ? fmt.money(abs) : fmt.moneyShort(abs)}
      </span>
    </>
  );
}

export function Calendar({ period, today, dayTotals, dayCounts, onSelect, selected = null, due, unchecked, tripDays }: CalendarProps) {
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
            const dueHere = future && !total ? due?.get(day) : undefined;
            const flagged = unchecked?.has(day) ?? false;
            const trip = tripDays?.get(day);
            const label = dayLabel(m, fmt, day, total, count, dueHere, flagged);
            return (
              <button
                key={day}
                type="button"
                aria-label={trip ? `${label} · ${m.calendar.tripDay(trip)}` : label}
                aria-current={isToday ? "date" : undefined}
                aria-pressed={isSelected}
                onClick={() => onSelect(day)}
                className={`relative flex h-12 min-w-0 flex-col items-center justify-start gap-px rounded-field px-0 pt-1.25 transition-colors md:h-20 md:items-start md:px-2.5 md:py-2 ${focusRing} ${
                  isSelected
                    ? "bg-inverse"
                    : isToday
                      ? "border-2 border-accent-fg bg-accent-tint"
                      : dueHere
                        ? "border border-dashed border-muted/60 bg-card hover:bg-card-raised"
                        : "bg-bg hover:bg-card-raised"
                }`}
              >
                {trip ? (
                  <span data-trip="true" aria-hidden="true" className={`absolute top-0.5 right-1 text-nano leading-none md:top-1.5 md:right-2 md:text-caption ${isSelected ? "text-accent-ink" : "text-accent-fg"}`}>
                    {"✈"}
                  </span>
                ) : null}
                <span
                  className={`text-caption font-semibold ${isSelected ? "text-accent-ink" : isToday ? "text-accent-fg" : future ? "text-muted/60" : "text-text"}`}
                >
                  {Number(day.slice(8))}
                </span>
                {total ? (
                  <span
                    className={`max-w-full truncate text-nano font-medium tabular-nums md:text-caption ${
                      isSelected ? "text-accent-inverse" : total < 0 ? "text-positive-fg" : "text-text"
                    }`}
                  >
                    <Amount fmt={fmt} pence={total} />
                    {flagged ? (
                      <span data-unchecked="true" aria-hidden="true" className="ml-px font-bold text-warning-fg">
                        !
                      </span>
                    ) : null}
                  </span>
                ) : dueHere ? (
                  <span data-due="true" className="max-w-full truncate text-nano font-medium tabular-nums text-muted md:text-caption">
                    <Amount fmt={fmt} pence={dueHere} />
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
