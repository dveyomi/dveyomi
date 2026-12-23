import { addDays, daysBetween, type IsoDate } from "./dates";
import { budgetContaining, paydayFor, type BankHoliday, type PaySettings } from "./payday";

/** A budget period. `end` is inclusive; `nextStart` is `end` + 1 day. */
export type Period = { start: IsoDate; end: IsoDate; nextStart: IsoDate };

/** A budget as stored (budget_periods), whatever rule made its dates. */
export type StoredPeriod = { start: IsoDate; end: IsoDate };

/** What a user's budget dates come from: their pay settings, their bank holidays and the budgets already stored. */
export type Paydays = { pay: PaySettings; holidays: readonly BankHoliday[]; stored: readonly StoredPeriod[] };

const fromStored = (s: StoredPeriod): Period => ({ start: s.start, end: s.end, nextStart: addDays(s.end, 1) });

/** The payday the pay settings give nearest `date` (the earlier one on a tie). */
function nearestPayday(date: IsoDate, pay: PaySettings, holidays: readonly BankHoliday[]): IsoDate {
  const { start, nextStart } = periodContaining(date, pay, holidays);
  return daysBetween(start, date) <= daysBetween(date, nextStart) ? start : nextStart;
}

/**
 * The payday a stored budget took: its start when that is a payday, else the payday before its start
 * when no payday falls inside it, else none. (0043's `private.edit_targets` follows the same rule.)
 */
function payTaken(s: StoredPeriod, around: (d: IsoDate) => Period): IsoDate | null {
  const own = around(s.start);
  if (own.start === s.start) return s.start;
  return own.nextStart > s.end ? own.start : null;
}

/**
 * The computed budget containing `date`, a day no stored budget covers, fitted between the stored
 * ones around it so budgets tile the calendar. A stored budget takes the place of the payday nearest
 * its start: that payday paid for it.
 * - It starts no earlier than the day after the last stored budget before `date`.
 * - The days before a stored budget after `date`, from the payday it took, end the budget before (a
 *   budget stored from Sun 20 Dec when the rule says Fri 18 Dec: 20 Nov – 19 Dec, not a two-day sliver).
 * - The days after a stored budget until the next payday join the budget after when the stored one
 *   took the payday before them (it started on it, or began after it with no payday inside, as R120's
 *   first budget does): a later payday set since (a month paid on a later day, 'after')
 *   left them no pay of their own, and a sliver of their own would get a whole income when renewed
 *   (Task 7, deferred from Task 0b). After an earlier payday they are a budget of their own, paid for by
 *   the payday that came while the stored one ran; after a changed day of the month, the next budget
 *   runs short or long once, as it always has.
 */
function fitted(date: IsoDate, { pay, holidays, stored }: Paydays): Period {
  const around = (d: IsoDate) => periodContaining(d, pay, holidays);
  const before = stored.filter((s) => s.end < date);
  const last = before.length ? before.reduce((a, b) => (a.end > b.end ? a : b)) : null;
  const next = stored.filter((s) => s.start > date).sort((a, b) => (a.start < b.start ? -1 : 1))[0] ?? null;
  // The payday the last stored budget took: its start when that is a payday these settings give, or,
  // for one that began between paydays with none inside it (R120's first budget, from today), the
  // payday before its start. One made under another day of the month, with a payday inside it, took
  // none: it keeps the rule a changed day has always had (the next budget runs short or long once).
  const tookLast = last ? payTaken(last, around) : null;
  const tookNext = next ? nearestPayday(next.start, pay, holidays) : null;
  const floor = last ? addDays(last.end, 1) : null;
  /** The first payday after `d` that the stored budget after didn't take. */
  const boundaryAfter = (d: IsoDate) => {
    let n = around(d).nextStart;
    while (n === tookNext) n = around(n).nextStart;
    return n;
  };

  let start = around(date).start;
  while (start === tookNext && (floor === null || start > floor)) start = around(addDays(start, -1)).start;
  let nextStart = boundaryAfter(date);
  if (floor !== null) {
    const unpaid = around(floor).start === tookLast;
    const first = boundaryAfter(floor);
    if (start <= floor || (unpaid && start === first)) start = floor;
    if (unpaid && start === floor && nextStart === first) nextStart = boundaryAfter(first);
  }
  let end = addDays(nextStart, -1);
  if (next && end >= next.start) end = addDays(next.start, -1);
  return { start, end, nextStart: addDays(end, 1) };
}

/**
 * The budget containing `date`, stored ones first (David, 21 Dec): a stored budget keeps the dates it
 * was made with, so the payday rule a user had then is never contradicted. Otherwise it is the one
 * the pay settings give, fitted around the stored ones (`fitted`), as `ensureCurrentPeriod` makes it.
 */
export function budgetPeriodContaining(date: IsoDate, paydays: Paydays): Period {
  const own = paydays.stored.find((s) => s.start <= date && date <= s.end);
  return own ? fromStored(own) : fitted(date, paydays);
}

/**
 * The budget of pay month `yearMonth` (`payMonthOf`): the stored one if there is one, else the
 * month's computed budget from its first day no stored budget covers.
 */
export function budgetPeriodInMonth(yearMonth: string, paydays: Paydays): Period {
  const { pay, holidays, stored } = paydays;
  const own = stored.filter((s) => payMonthOf(s.start, pay, holidays) === yearMonth).at(-1);
  if (own) return fromStored(own);
  const p = periodStartingInMonth(yearMonth, pay, holidays);
  let day = p.start;
  for (let s = stored.find((x) => x.start <= day && day <= x.end); s && day <= p.end; s = stored.find((x) => x.start <= day && day <= x.end)) {
    day = addDays(s.end, 1);
  }
  return budgetPeriodContaining(day <= p.end ? day : p.start, paydays);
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
