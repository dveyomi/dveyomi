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

/** "2026-08" -> "Aug 2026" (zh-TW: "2026年8月"), a past trip's month (H1-2, H4-5). Sep, never Sept (R38). */
export function formatShortMonthYear(m: YearMonth, locale: Locale = "en-GB"): string {
  if (locale !== "en-GB") return formatMonthYear(m, locale);
  const [y, mo] = m.split("-").map(Number);
  return new Intl.DateTimeFormat(locale, { month: "short", year: "numeric", timeZone: "UTC" }).format(Date.UTC(y, mo - 1, 1)).replace(/\bSept\b/, "Sep");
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

/**
 * Where an expense's money came from (R135): this budget, a trip's own money, or a savings fund. A trip or
 * fund is told apart by its fund's id; the name is only what it reads as (two funds can share one).
 */
export type SpendSource = { kind: "budget" } | { kind: "trip"; fundId: string; name: string } | { kind: "fund"; fundId: string; name: string };
type OtherSource = Exclude<SpendSource, { kind: "budget" }>;
/** An expense with its source, as Expenses and Analytics count it. */
export type SourcedTxn = Txn & { source: SpendSource };

const sourceKey = (s: SpendSource) => (s.kind === "budget" ? "budget" : s.fundId);
const inside = <T extends Txn>(txns: readonly T[], period: Period) => txns.filter((t) => t.date >= period.start && t.date <= period.end);

/**
 * "Spent" split by where the money came from (FX4s): from your budget, then each trip, then each fund, each
 * largest first. Sources with nothing spent are left out; together they add up to the total.
 */
export function spentBySource(txns: readonly SourcedTxn[], period: Period): {
  totalPence: number;
  budgetPence: number;
  others: (OtherSource & { pence: number })[];
} {
  const sums = new Map<string, OtherSource & { pence: number }>();
  let budgetPence = 0;
  let totalPence = 0;
  for (const t of inside(txns, period)) {
    totalPence += t.amountPence;
    if (t.source.kind === "budget") {
      budgetPence += t.amountPence;
      continue;
    }
    const key = sourceKey(t.source);
    const row = sums.get(key) ?? { ...t.source, pence: 0 };
    row.pence += t.amountPence;
    sums.set(key, row);
  }
  const others = [...sums.values()]
    .filter((r) => r.pence !== 0)
    .sort((a, b) => (a.kind === b.kind ? b.pence - a.pence || a.name.localeCompare(b.name) : a.kind === "trip" ? -1 : 1));
  return { totalPence, budgetPence, others };
}

/** Analytics' "Budget only" (B7f): the expenses Left to spend counts, none paid from a trip's money or a fund. */
export function budgetOnly<T extends Txn>(txns: readonly T[]): T[] {
  return txns.filter((t) => t.fundId === null);
}

/** A category's change since last budget (B7e): amber more, green less, grey Same or Not last time. */
export type CategoryChange = { kind: "more" | "less"; pence: number } | { kind: "same" } | { kind: "new" };

const change = (now: number, then: number): CategoryChange =>
  then === 0 && now !== 0 ? { kind: "new" } : now === then ? { kind: "same" } : now > then ? { kind: "more", pence: now - then } : { kind: "less", pence: then - now };

/**
 * Each category's change against the whole previous budget (or month), for the categories spent in now.
 * Null on a first budget (nothing spent in the previous one): no comparison is shown at all (R136).
 */
export function categoryChanges(txns: readonly Txn[], current: Period, previous: Period): Map<string, CategoryChange> | null {
  const before = totalsByCategory(inside(txns, previous), previous);
  if (before.size === 0) return null;
  const now = totalsByCategory(inside(txns, current), current);
  return new Map([...now].map(([id, pence]) => [id, change(pence, before.get(id) ?? 0)]));
}

/** The total's change against the whole previous budget: the categories' changes added up. Null on a first budget. */
export function totalChange(txns: readonly Txn[], current: Period, previous: Period): CategoryChange | null {
  const then = totalSpent(inside(txns, previous), previous);
  if (inside(txns, previous).length === 0) return null;
  const c = change(totalSpent(inside(txns, current), current), then);
  return c.kind === "new" ? { kind: "more", pence: totalSpent(inside(txns, current), current) } : c;
}

/** Where a category's money came from when not all of it was the budget's (B7e line 2). */
export type CategorySource =
  | { kind: "all"; source: OtherSource }
  | { kind: "part"; pence: number; from: "savings" | { trip: string } | "elsewhere" };

/**
 * B7e's second line: "From Japan trip" when one trip or fund paid for all of it, "£100 from savings" when
 * savings funds paid part, "£X from Japan trip" when one trip did, and "£X from trips and savings" for a
 * mix. Null when the budget paid for all of it (the line says how many expenses).
 */
export function categorySource(txns: readonly SourcedTxn[], categoryId: string, period: Period): CategorySource | null {
  const mine = inside(txns, period).filter((t) => t.categoryId === categoryId);
  const outside = mine.filter((t) => t.source.kind !== "budget");
  if (outside.length === 0) return null;
  const pence = outside.reduce((sum, t) => sum + t.amountPence, 0);
  const keys = new Set(outside.map((t) => sourceKey(t.source)));
  const first = outside[0].source as OtherSource;
  if (outside.length === mine.length && keys.size === 1) return { kind: "all", source: first };
  const kinds = new Set(outside.map((t) => t.source.kind));
  if (kinds.size === 1 && first.kind === "fund") return { kind: "part", pence, from: "savings" };
  if (keys.size === 1 && first.kind === "trip") return { kind: "part", pence, from: { trip: first.name } };
  return { kind: "part", pence, from: "elsewhere" };
}
