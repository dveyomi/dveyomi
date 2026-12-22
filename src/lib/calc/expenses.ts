import type { Locale } from "@/lib/locale";
import type { Txn } from "./budget";
import { compareToPrevious, type Comparison } from "./comparison";
import { addDays, daysBetween, type IsoDate } from "./dates";
import { divRound } from "./money";
import { monthlyOn, type BankHoliday, type PaySettings } from "./payday";
import { budgetPeriodContaining, budgetPeriodInMonth, payMonthOf, type Paydays, type Period, type StoredPeriod } from "./periods";
import { totalsByCategory, totalsByDay, totalSpent } from "./totals";

/**
 * The Expenses tab's figures (§5.6). Every total here INCLUDES fund-paid
 * expenses (§5.7), unlike the Budget tab's `summarise`.
 */

/** Calendar months (the default) or budget periods. */
export type ExpenseRange = "month" | "period";
/** A month as YYYY-MM. */
export type YearMonth = string;

export function isYearMonth(s: unknown): s is YearMonth {
  return typeof s === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(s);
}

export function shiftYearMonth(m: YearMonth, delta: number): YearMonth {
  const [y, mo] = m.split("-").map(Number);
  const idx = y * 12 + (mo - 1) + delta;
  return `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, "0")}`;
}

const monthFormats = new Map<string, Intl.DateTimeFormat>();
function monthFormat(locale: Locale, withYear: boolean): Intl.DateTimeFormat {
  const key = `${locale}|${withYear}`;
  let f = monthFormats.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat(locale, { month: "long", ...(withYear ? { year: "numeric" } : {}), timeZone: "UTC" });
    monthFormats.set(key, f);
  }
  return f;
}

/** "2026-11" -> "November" (zh-TW: "11月"). */
export function formatMonth(m: YearMonth, locale: Locale = "en-GB"): string {
  const [y, mo] = m.split("-").map(Number);
  return monthFormat(locale, false).format(Date.UTC(y, mo - 1, 1));
}

/** "2026-11" -> "November 2026" (zh-TW: "2026年11月"). */
export function formatMonthYear(m: YearMonth, locale: Locale = "en-GB"): string {
  const [y, mo] = m.split("-").map(Number);
  return monthFormat(locale, true).format(Date.UTC(y, mo - 1, 1));
}

export type ExpenseWindow = {
  /** The month the window starts in: the calendar month, or the month the budget period starts. */
  month: YearMonth;
  current: Period;
  previous: Period;
};

/**
 * The dates the Expenses tab shows. "month": calendar month `month` (today's
 * by default). "period": the budget period starting in `month`, by default the
 * one containing today: a stored budget keeps its dates (`budgetPeriodContaining`), others follow the pay settings.
 */
export function expenseWindow(
  range: ExpenseRange,
  month: YearMonth | null,
  pay: PaySettings,
  holidays: readonly BankHoliday[],
  today: IsoDate,
  stored: readonly StoredPeriod[] = [],
): ExpenseWindow {
  // A calendar month is the 1st to the month's end; a budget is the stored one where there is one.
  const paydays: Paydays = range === "month" ? { pay: monthlyOn(1), holidays: [], stored: [] } : { pay, holidays, stored };
  const current = month ? budgetPeriodInMonth(month, paydays) : budgetPeriodContaining(today, paydays);
  return {
    month: payMonthOf(current.start, paydays.pay, paydays.holidays),
    current,
    previous: budgetPeriodContaining(addDays(current.start, -1), paydays),
  };
}

/** Monday-first weeks covering `period`; days outside it are null. */
export function calendarWeeks(period: Period): (IsoDate | null)[][] {
  // 2024-01-01 was a Monday.
  const lead = (((daysBetween("2024-01-01", period.start) % 7) + 7) % 7);
  const days: (IsoDate | null)[] = Array.from({ length: lead }, () => null);
  for (let d = period.start; d <= period.end; d = addDays(d, 1)) days.push(d);
  while (days.length % 7 !== 0) days.push(null);
  return Array.from({ length: days.length / 7 }, (_, i) => days.slice(i * 7, i * 7 + 7));
}

/** A category's spend in the window and its whole-percent share of the total. */
export type CategoryShare = { categoryId: string; pence: number; percent: number };
/** A slice of the category chart: a category, or (null) everything folded into "Other". */
export type CategorySlice = { categoryId: string | null; pence: number; percent: number };

export type ExpensesSummary = {
  totalPence: number;
  /** Day totals inside the window. */
  byDay: Map<IsoDate, number>;
  /** Largest first. */
  categories: CategoryShare[];
  /** Against the previous window (same elapsed days while current); null with no previous expenses. */
  comparison: Comparison | null;
};

const share = (pence: number, total: number) => (total === 0 ? 0 : divRound(pence * 100, total));

/** Everything the Expenses tab shows for `current`, from expenses spanning `previous` and `current`. */
export function summariseExpenses(txns: Txn[], current: Period, previous: Period, today: IsoDate): ExpensesSummary {
  const inWindow = txns.filter((t) => t.date >= current.start && t.date <= current.end);
  const totalPence = totalSpent(inWindow, current);
  const categories = [...totalsByCategory(inWindow, current)]
    .map(([categoryId, pence]) => ({ categoryId, pence, percent: share(pence, totalPence) }))
    .sort((a, b) => b.pence - a.pence || a.categoryId.localeCompare(b.categoryId));
  return {
    totalPence,
    byDay: totalsByDay(inWindow),
    categories,
    comparison: compareToPrevious(txns, current, previous, today),
  };
}

/** The chart's slices: the `keep` largest categories, then the rest as one "Other" slice. */
export function foldCategories(shares: CategoryShare[], keep: number, totalPence: number): CategorySlice[] {
  if (shares.length <= keep) return shares;
  const rest = shares.slice(keep).reduce((sum, s) => sum + s.pence, 0);
  return [...shares.slice(0, keep), { categoryId: null, pence: rest, percent: share(rest, totalPence) }];
}

/** How full a calendar day's bar is, and whether it stops at the scale with a break mark (B1, B4). */
export type DayBar = { percent: number; broken: boolean };

/**
 * The 3-tall bar under each day with spending (B1, B4). The scale is 3x a normal day, a normal day being
 * the average of the days with spending, leaving out the biggest (so one rent day doesn't flatten the rest);
 * a bigger day fills the bar and gets a break mark. Days with nothing spent or money back get no bar.
 */
export function dayBars(byDay: ReadonlyMap<IsoDate, number>): Map<IsoDate, DayBar> {
  const spent = [...byDay].filter(([, pence]) => pence > 0);
  const amounts = spent.map(([, pence]) => pence).sort((a, b) => a - b);
  const rest = amounts.length > 1 ? amounts.slice(0, -1) : amounts;
  const normal = rest.reduce((sum, p) => sum + p, 0) / Math.max(rest.length, 1);
  const scale = normal * 3;
  return new Map(
    spent.map(([day, pence]) => [day, pence > scale ? { percent: 100, broken: true } : { percent: Math.max(1, Math.round((pence * 100) / scale)), broken: false }]),
  );
}

/** One side of Needs and wants (B7a): its spend, its share of income, the guide's share and its categories. */
export type NeedsWantsSide = { pence: number; percent: number; guidePercent: number; categoryIds: string[]; over: boolean };

/** The common guide: up to 50% of income on needs and 30% on wants (20% saved). */
const GUIDE = { need: 50, want: 30 } as const;

/**
 * Needs and wants against income (B7a): each side's spend, its whole-percent share of `incomePence`
 * (of the spending when there is no income, a calendar month), and whether it is past the guide.
 * Categories stay largest first; one with no kind counts as a want.
 */
export function needsWants(
  categories: readonly CategoryShare[],
  kinds: ReadonlyMap<string, "need" | "want">,
  incomePence: number | null,
): { needs: NeedsWantsSide; wants: NeedsWantsSide } {
  const total = categories.reduce((s, c) => s + c.pence, 0);
  const base = incomePence && incomePence > 0 ? incomePence : total;
  const side = (kind: "need" | "want"): NeedsWantsSide => {
    const mine = categories.filter((c) => (kinds.get(c.categoryId) ?? "want") === kind);
    const pence = mine.reduce((s, c) => s + c.pence, 0);
    const percent = share(pence, base);
    return { pence, percent, guidePercent: GUIDE[kind], categoryIds: mine.map((c) => c.categoryId), over: percent > GUIDE[kind] };
  };
  return { needs: side("need"), wants: side("want") };
}
