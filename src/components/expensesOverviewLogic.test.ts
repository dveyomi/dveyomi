import { describe, expect, it } from "vitest";
import { makeI18n } from "@/i18n/format";
import { monthlyOn, type DueItem } from "@/lib/calc";
import type { ExpenseTxn, ExpensesView } from "@/lib/data/expenses";
import type { UpcomingView } from "@/lib/data/recurring";
import type { Trip } from "@/lib/data/trips";
import { analyticsView, billsLine, dueOn, expensesHref, periodView, spentCaptions, tripDaysIn } from "./expensesOverviewLogic";

const { m, fmt } = makeI18n("en-GB", "GBP");
const PERIOD = { start: "2026-11-24", end: "2026-12-23", nextStart: "2026-12-24" };
const NEXT = { start: "2026-12-24", end: "2027-01-23", nextStart: "2027-01-24" };
const TODAY = "2026-12-13";

function txn(id: string, amountPence: number, date: string, extra: Partial<ExpenseTxn> = {}): ExpenseTxn {
  return {
    id, name: id, amountPence, date, categoryId: "bills", categoryName: "Bills", categoryKind: "need", fundId: null, fundName: null,
    automatic: false, paidWith: "card", cash: null, source: { kind: "budget" }, ...extra,
  };
}
function data(transactions: ExpenseTxn[], over: Partial<ExpensesView> = {}): ExpensesView {
  return {
    range: "period",
    window: { month: "2026-11", current: PERIOD, previous: { start: "2026-10-24", end: "2026-11-23", nextStart: "2026-11-24" } },
    currentPeriodMonth: "2026-11",
    payContext: { pay: monthlyOn(24), holidays: [], stored: [] },
    incomePence: null,
    transactions,
    categories: [{ id: "bills", name: "Bills", kind: "need" }],
    ...over,
  };
}
const due = (date: string, pence: number): DueItem => ({ ruleId: date, name: "Phone", categoryId: "bills", frequency: "monthly", date, pence });
const upcoming = (over: Partial<UpcomingView> = {}): UpcomingView => ({ period: PERIOD, nextPeriod: NEXT, due: [due("2026-12-15", 1000)], next: [due("2027-01-15", 1000)], paid: [], hasRules: true, ...over });

describe("expensesHref", () => {
  it("leaves out each default", () => {
    expect(expensesHref({ range: "period", month: null })).toBe("/expenses");
    expect(expensesHref({ range: "month", month: "2026-11", view: "analytics" })).toBe("/expenses?range=month&month=2026-11&view=analytics");
    expect(expensesHref({ range: "period", month: "2026-10", path: "/expenses/all" })).toBe("/expenses/all?month=2026-10");
  });
});

describe("tripDaysIn", () => {
  const trip = (startDate: string, endDate: string) => ({ name: "Taiwan", startDate, endDate }) as Trip;
  it("keeps only the days inside the period, across its start and its end", () => {
    expect([...tripDaysIn([trip("2026-11-20", "2026-11-25")], PERIOD).keys()]).toEqual(["2026-11-24", "2026-11-25"]);
    expect([...tripDaysIn([trip("2026-12-22", "2027-01-15")], PERIOD).keys()]).toEqual(["2026-12-22", "2026-12-23"]);
    expect(tripDaysIn([trip("2027-02-01", "2027-02-05")], PERIOD).size).toBe(0);
  });
});

describe("periodView", () => {
  it("counts only the period's expenses, by day", () => {
    const v = periodView(data([txn("a", 100, "2026-12-01"), txn("b", 100, "2026-12-01"), txn("old", 100, "2026-11-01")]), TODAY, upcoming(), false);
    expect(v.inWindow.map((t) => t.id)).toEqual(["a", "b"]);
    expect([...v.dayCounts]).toEqual([["2026-12-01", 2]]);
    expect(v).toMatchObject({ firstDay: false, welcome: false, hasRules: true, inviteRules: false });
  });
  it("shows nothing due once the period shown is over", () => {
    const v = periodView(data([]), "2026-12-25", upcoming(), false);
    expect(v.dueNow).toEqual([]);
    expect(v.dueDays).toBeUndefined();
    expect(v).toMatchObject({ hasRules: false, inviteRules: false });
  });
  it("welcomes on an empty first day, and with no budget; an expense ends it", () => {
    expect(periodView(data([]), PERIOD.start, upcoming(), false)).toMatchObject({ firstDay: true, welcome: true });
    expect(periodView(data([]), TODAY, undefined, true)).toMatchObject({ firstDay: false, welcome: true });
    expect(periodView(data([txn("a", 100, PERIOD.start)]), PERIOD.start, upcoming(), false)).toMatchObject({ firstDay: true, welcome: false });
  });
});

describe("what is due", () => {
  it("names the bills left to pay, unless there are none or no budget", () => {
    expect(billsLine(m, fmt, upcoming().due, upcoming(), false)).toBe(m.ds.billsBy("£10.00", fmt.dayMonth(PERIOD.end)));
    expect(billsLine(m, fmt, [], upcoming(), false)).toBeNull();
    expect(billsLine(m, fmt, upcoming().due, upcoming(), true)).toBeNull();
  });
  it("lists a day ahead's payments, in this budget or the next, and none for today or before", () => {
    expect(dueOn("2026-12-15", TODAY, upcoming().due, upcoming())).toHaveLength(1);
    expect(dueOn("2027-01-15", TODAY, upcoming().due, upcoming())).toHaveLength(1);
    expect(dueOn("2026-12-15", "2026-12-15", upcoming().due, upcoming())).toEqual([]);
  });
});

describe("spentCaptions", () => {
  it("names this budget, an older one, and a month", () => {
    expect(spentCaptions(m, fmt, data([]))).toEqual({ calendar: m.overview.sources.caption, ring: m.overview.ringThisBudget });
    expect(spentCaptions(m, fmt, data([], { currentPeriodMonth: "2026-12" })).calendar).toBe(m.overview.spentThisPeriod);
    expect(spentCaptions(m, fmt, data([], { range: "month" })).ring).toBe("Spent in November");
  });
});

describe("analyticsView", () => {
  const fund = { fundId: "f", fundName: "Taiwan", source: { kind: "fund" as const, fundId: "f", name: "Taiwan" } };
  const all = data([txn("a", 1000, "2026-12-01"), txn("b", 500, "2026-12-02", fund), txn("old", 1000, "2026-11-01")]);
  it("Everything counts fund money and says where it came from; Budget only leaves it out", () => {
    const everything = analyticsView(m, fmt, all, "everything", TODAY);
    expect(everything.shown.totalPence).toBe(1500);
    expect(everything.counts.get("bills")).toBe(2);
    expect(everything.sources.has("bills")).toBe(true);
    expect(everything.comparison.total).toBe(m.overview.ringChange.more("£5.00"));
    const budget = analyticsView(m, fmt, all, "budget", TODAY);
    expect(budget.shown.totalPence).toBe(1000);
    expect(budget.counts.get("bills")).toBe(1);
    expect(budget.sources.size).toBe(0);
    expect(budget.comparison.total).toBe(m.overview.ringChange.same);
  });
  it("has no comparison when nothing was spent before", () => {
    expect(analyticsView(m, fmt, data([txn("a", 1000, "2026-12-01")]), "everything", TODAY).comparison).toMatchObject({ total: null, against: null });
  });
});
