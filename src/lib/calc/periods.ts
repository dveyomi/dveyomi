import { addDays, daysBetween, type IsoDate } from "./dates";
import { budgetContaining, paydayFor, type BankHoliday, type PaySettings } from "./payday";

/** A budget period. `end` is inclusive; `nextStart` is `end` + 1 day. */
export type Period = { start: IsoDate; end: IsoDate; nextStart: IsoDate };

/** A budget as stored (budget_periods), whatever rule made its dates. */
export type StoredPeriod = { start: IsoDate; end: IsoDate };

/** What a user's budget dates come from: their pay settings, their bank holidays and the budgets already stored. */
export type Paydays = { pay: PaySettings; holidays: readonly BankHoliday[]; stored: readonly StoredPeriod[] };

const fromStored = (s: StoredPeriod): Period => ({ start: s.start, end: s.end, nextStart: addDays(s.end, 1) });

/** A computed budget cut so it overlaps no stored one: it starts after any it would cover the start of, and ends before the next. */
function fitAround(p: Period, stored: readonly StoredPeriod[]): Period {
  let { start, end } = p;
  for (const s of stored) {
    if (s.start < start && s.end >= start) start = addDays(s.end, 1);
    if (s.start > start && s.start <= end) end = addDays(s.start, -1);
  }
  return { start, end, nextStart: addDays(end, 1) };
}

/**
 * The budget containing `date`, stored ones first (David, 21 Dec): a stored budget keeps the dates it
 * was made with, so the payday rule a user had then is never contradicted. Otherwise it is the one
 * the pay settings give, cut so it doesn't overlap a stored one, as `ensureCurrentPeriod` makes it.
 */
export function budgetPeriodContaining(date: IsoDate, { pay, holidays, stored }: Paydays): Period {
  const own = stored.find((s) => s.start <= date && date <= s.end);
  return own ? fromStored(own) : fitAround(periodContaining(date, pay, holidays), stored);
}

/** The budget of pay month `yearMonth` (`payMonthOf`), the stored one if there is one. */
export function budgetPeriodInMonth(yearMonth: string, { pay, holidays, stored }: Paydays): Period {
  const own = stored.filter((s) => payMonthOf(s.start, pay, holidays) === yearMonth).at(-1);
  return own ? fromStored(own) : fitAround(periodStartingInMonth(yearMonth, pay, holidays), stored);
}

/** The budget containing `date`: from the last payday on or before it (R122, `payday.ts`). */
export function periodContaining(date: IsoDate, pay: PaySettings, holidays: readonly BankHoliday[]): Period {
  const { start, nextStart } = budgetContaining(date, pay, holidays);
  return { start, end: addDays(nextStart, -1), nextStart };
}

/** The budget starting on month `yearMonth`'s payday ("2026-11"). With `monthlyOn(1)` it is that calendar month. */
export function periodStartingInMonth(yearMonth: string, pay: PaySettings, holidays: readonly BankHoliday[]): Period {
  return periodContaining(paydayFor(yearMonth, pay, holidays), pay, holidays);
}

/**
 * The month whose payday starts the budget beginning on `start`: the key periodStartingInMonth
 * takes. Usually the start's own month, but a payday moved over a month end keeps its month (1 May
 * 2027 is a Saturday, so May's budget starts Fri 30 Apr). Every 4 weeks: the start's month.
 */
export function payMonthOf(start: IsoDate, pay: PaySettings, holidays: readonly BankHoliday[]): string {
  const own = start.slice(0, 7);
  if (pay.schedule === "every_4_weeks" || paydayFor(own, pay, holidays) === start) return own;
  for (const delta of [1, -1]) {
    const [y, m] = own.split("-").map(Number);
    const idx = y * 12 + (m - 1) + delta;
    const month = `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, "0")}`;
    if (paydayFor(month, pay, holidays) === start) return month;
  }
  return own;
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
