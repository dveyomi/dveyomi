import type { Format } from "@/i18n/format";
import type { Messages } from "@/i18n/messages";
import {
  addDays,
  budgetOnly,
  categoryChanges,
  categorySource,
  dueByDay,
  leftToPay,
  summariseExpenses,
  totalChange,
  type ExpenseRange,
  type IsoDate,
  type YearMonth,
} from "@/lib/calc";
import type { ExpensesView } from "@/lib/data/expenses";
import type { UpcomingView } from "@/lib/data/recurring";
import type { Trip } from "@/lib/data/trips";
import type { AnalyticsScope } from "./analyticsScope";

/** The Expenses screen's calculations (ExpensesOverview.tsx), kept out of the component so each can be read and tested on its own. */

export type ExpensesTab = "calendar" | "analytics";

/**
 * The Expenses URLs: ?range=month, ?month=YYYY-MM and ?view=analytics, each left out at its default
 * (this budget, the calendar). `path` is /expenses, or /expenses/all for the full list.
 */
export function expensesHref({
  range,
  month,
  view = "calendar",
  path = "/expenses",
}: {
  range: ExpenseRange;
  month: YearMonth | null;
  view?: ExpensesTab;
  path?: string;
}) {
  const params = new URLSearchParams();
  if (range === "month") params.set("range", "month");
  if (month) params.set("month", month);
  if (view === "analytics") params.set("view", "analytics");
  const query = params.toString();
  return query ? `${path}?${query}` : path;
}

function countBy<T, K>(items: readonly T[], keyOf: (item: T) => K): Map<K, number> {
  const counts = new Map<K, number>();
  for (const item of items) counts.set(keyOf(item), (counts.get(keyOf(item)) ?? 0) + 1);
  return counts;
}

/** Each day of a trip that falls in the period, with the trip's name, for the calendar's stripes. */
export function tripDaysIn(trips: readonly Trip[], period: { start: IsoDate; end: IsoDate }): Map<IsoDate, string> {
  const days = new Map<IsoDate, string>();
  for (const trip of trips) {
    const from = trip.startDate > period.start ? trip.startDate : period.start;
    const to = trip.endDate < period.end ? trip.endDate : period.end;
    for (let d = from; d <= to; d = addDays(d, 1)) days.set(d, trip.name);
  }
  return days;
}

/** What was spent and what is due in the period shown. What is due shows only while the period holds today. */
export function periodView(data: ExpensesView, today: IsoDate, upcoming: UpcomingView | undefined, noBudget: boolean) {
  const { current, previous } = data.window;
  const inWindow = data.transactions.filter((t) => t.date >= current.start && t.date <= current.end);
  const inProgress = today >= current.start && today <= current.end;
  const live = inProgress ? upcoming : undefined;
  const firstDay = !noBudget && live?.period.start === today;
  return {
    summary: summariseExpenses(data.transactions, current, previous, today),
    inWindow,
    dayCounts: countBy(inWindow, (t) => t.date),
    dueNow: live ? live.due : [],
    dueDays: live ? dueByDay([...live.due, ...live.next]) : undefined,
    /** Nothing set up to repeat yet: Coming up shows as an invitation (E3). */
    inviteRules: live !== undefined && !live.hasRules,
    hasRules: live !== undefined && live.hasRules,
    firstDay,
    // A4 and A5: an empty Recent keeps its heading and the Coming up invitation goes under it.
    welcome: inWindow.length === 0 && (firstDay || noBudget),
  };
}

/** The captions over the total: "Spent" with its ⓘ for this budget (FX4), else which budget or month it was. */
export function spentCaptions(m: Messages, fmt: Format, data: ExpensesView) {
  const o = m.overview;
  const isPeriod = data.range === "period";
  const thisBudget = isPeriod && data.window.month === data.currentPeriodMonth;
  const spent = thisBudget ? o.spentThisBudget : isPeriod ? o.spentThisPeriod : o.spentIn(fmt.month(data.window.month));
  return { calendar: thisBudget ? o.sources.caption : spent, ring: thisBudget ? o.ringThisBudget : spent };
}

/** "£122.98 bills by 23 Dec", or null with nothing left to pay (or no budget yet). */
export function billsLine(m: Messages, fmt: Format, dueNow: UpcomingView["due"], upcoming: UpcomingView | undefined, noBudget: boolean): string | null {
  const left = leftToPay(dueNow);
  return !noBudget && left.count > 0 && upcoming ? m.ds.billsBy(fmt.money(left.totalPence), fmt.dayMonth(upcoming.period.end)) : null;
}

/** What is due on a day ahead (B3); nothing for today or a past day. */
export function dueOn(day: IsoDate, today: IsoDate, dueNow: UpcomingView["due"], upcoming: UpcomingView | undefined) {
  return day > today ? dueNow.concat(upcoming?.next ?? []).filter((d) => d.date === day) : [];
}

/** The ring's line against the period before: more, less or the same, and what it's compared with. */
function ringComparison(m: Messages, fmt: Format, data: ExpensesView, txns: ExpensesView["transactions"]) {
  const o = m.overview;
  const { current, previous } = data.window;
  const change = totalChange(txns, current, previous);
  const changes = categoryChanges(txns, current, previous);
  if (!change) return { total: null, against: null, changes };
  return {
    total: change.kind === "more" ? o.ringChange.more(fmt.money(change.pence)) : change.kind === "less" ? o.ringChange.less(fmt.money(change.pence)) : o.ringChange.same,
    against: o.comparedWith(data.range === "period" ? fmt.periodRange(previous.start, previous.end) : fmt.monthYear(previous.start.slice(0, 7))),
    changes,
  };
}

/**
 * Analytics counts Everything (the Spent above, FX4) or Budget only (what Left to spend counts, B7f);
 * Needs and wants always count budget spending only (B7e).
 */
export function analyticsView(m: Messages, fmt: Format, data: ExpensesView, scope: AnalyticsScope, today: IsoDate) {
  const { current, previous } = data.window;
  const budgetTxns = budgetOnly(data.transactions);
  const everything = summariseExpenses(data.transactions, current, previous, today);
  const budget = summariseExpenses(budgetTxns, current, previous, today);
  const onlyBudget = scope === "budget";
  const scoped = onlyBudget ? budgetTxns : data.transactions;
  const counts = countBy(
    scoped.filter((t) => t.date >= current.start && t.date <= current.end),
    (t) => t.categoryId,
  );
  const sources = new Map(
    onlyBudget
      ? []
      : [...counts.keys()].flatMap((id) => {
          const src = categorySource(data.transactions, id, current);
          return src ? [[id, src] as const] : [];
        }),
  );
  return { everything, budget, shown: onlyBudget ? budget : everything, counts, sources, comparison: ringComparison(m, fmt, data, scoped) };
}
