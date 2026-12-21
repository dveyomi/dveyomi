import { addDays, daysBetween, type IsoDate } from "./dates";
import { budgetContaining, paydayFor, type BankHoliday, type PaySettings } from "./payday";

/** A budget period. `end` is inclusive; `nextStart` is `end` + 1 day. */
export type Period = { start: IsoDate; end: IsoDate; nextStart: IsoDate };

/** The budget containing `date`: from the last payday on or before it (R122, `payday.ts`). */
export function periodContaining(date: IsoDate, pay: PaySettings, holidays: readonly BankHoliday[]): Period {
  const { start, nextStart } = budgetContaining(date, pay, holidays);
  return { start, end: addDays(nextStart, -1), nextStart };
}

/** The budget starting on month `yearMonth`'s payday ("2026-11"). With `monthlyOn(1)` it is that calendar month. */
export function periodStartingInMonth(yearMonth: string, pay: PaySettings, holidays: readonly BankHoliday[]): Period {
  return periodContaining(paydayFor(yearMonth, pay, holidays), pay, holidays);
}

/** Days remaining in the period counting `today`; at least 1. */
export function daysLeft(period: Period, today: IsoDate): number {
  return Math.max(1, daysBetween(today, period.nextStart));
}

export function previousPeriod(period: Period, pay: PaySettings, holidays: readonly BankHoliday[]): Period {
  return periodContaining(addDays(period.start, -1), pay, holidays);
}

/**
 * The period that starts on `start` and runs until the next payday. After a
 * change of payday the next budget is this one: it starts the day after the
 * current one ends and ends the day before the new payday.
 */
export function periodStartingOn(start: IsoDate, pay: PaySettings, holidays: readonly BankHoliday[]): Period {
  const { end, nextStart } = periodContaining(start, pay, holidays);
  return { start, end, nextStart };
}

/** "First day of the month" for 1, otherwise an ordinal such as "25th". */
export function startDayLabel(day: number): string {
  if (day === 1) return "First day of the month";
  const tens = day % 100;
  const suffix = tens >= 11 && tens <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as const)[day % 10 as 1 | 2 | 3] ?? "th";
  return `${day}${suffix}`;
}
