import { addDays, daysBetween, type IsoDate } from "@/lib/calc";

/**
 * Today as the test database sees it (Postgres `current_date`, UTC). Functions that take a
 * `today` (record_leftover, close_cash, import_expenses) refuse one more than a day away from
 * it, so a database test must never pin today to a fixed date: it passes the day it's written
 * and fails from the day after (28 tests did exactly that).
 */
export function realToday(): IsoDate {
  return new Date().toISOString().slice(0, 10) as IsoDate;
}

/**
 * Write a test's dates as fixed, readable dates around the day you wrote it, then run each through
 * the returned function: they all move by the same number of days, so `at(writtenOn)` is the real
 * today and every gap between dates (period lengths, days before or after today) stays the same.
 *
 *   const at = datesFrom("2026-11-21");
 *   const TODAY = at("2026-11-21");
 *   await insertPeriod(u, at("2026-11-01"), at("2026-11-30"));
 */
export function datesFrom(writtenOn: IsoDate): (date: IsoDate) => IsoDate {
  const shift = daysBetween(writtenOn, realToday());
  return (date) => addDays(date, shift);
}

/** True when test source fixes today to a date: `const TODAY = "2026-…"` or `p_today: "2026-…"`. */
export function pinnedToday(source: string): boolean {
  return /\bTODAY\s*=\s*["']\d{4}-\d{2}-\d{2}["']/.test(source) || /\bp_today\s*:\s*["']\d{4}-\d{2}-\d{2}["']/.test(source);
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/**
 * The English month name of a date, as the app labels it ("November"). A shifted date's month moves
 * with the calendar, so expected labels come from here, never a month written into the test:
 * `monthName(at("2026-11-01"))`, not `"November"`.
 */
export function monthName(date: IsoDate): string {
  return MONTHS[Number(date.slice(5, 7)) - 1];
}

/** True when a source line puts a month name inside a string (comments and test titles don't count). */
export function namesAShiftedMonth(line: string): boolean {
  if (/^\s*(it|test|describe)(\.\w+)?\(/.test(line)) return false;
  const code = line.replace(/\/\/.*$/, "").replace(/^\s*(\/\*\*?|\*).*$/, "");
  const month = MONTHS.join("|");
  return new RegExp(`["'\`][^"'\`]*\\b(${month})\\b[^"'\`]*["'\`]`).test(code);
}
