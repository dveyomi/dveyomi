import { describe, expect, it } from "vitest";
import type { Txn } from "./budget";
import {
  needsWants,
  calendarWeeks,
  dayBars,
  expenseWindow,
  foldCategories,
  formatMonth,
  formatMonthYear,
  formatShortMonthYear,
  isYearMonth,
  shiftYearMonth,
  summariseExpenses,
  spentBySource,
  budgetOnly,
  categoryChanges,
  totalChange,
  categorySource,
  type SourcedTxn,
  type SpendSource,
} from "./expenses";
import { monthlyOn } from "./payday";
import { formatGBPShort } from "./money";

let n = 0;
const txn = (date: string, amountPence: number, categoryId = "food", fundId: string | null = null): Txn => ({
  id: `t${++n}`,
  date,
  amountPence,
  categoryId,
  fundId,
});

describe("year-months", () => {
  it("recognises YYYY-MM only", () => {
    expect(isYearMonth("2026-11")).toBe(true);
    expect(isYearMonth("2026-13")).toBe(false);
    expect(isYearMonth("2026-1")).toBe(false);
    expect(isYearMonth("2026-11-01")).toBe(false);
    expect(isYearMonth(undefined)).toBe(false);
  });

  it("shifts across year ends", () => {
    expect(shiftYearMonth("2026-01", -1)).toBe("2025-12");
    expect(shiftYearMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftYearMonth("2026-11", 0)).toBe("2026-11");
  });

  it("formats for people", () => {
    expect(formatMonthYear("2026-11")).toBe("November 2026");
    expect(formatMonth("2026-11")).toBe("November");
  });

  it("a short month and year for a past trip (H1-2, H4-5): three letters, Sep never Sept (R38)", () => {
    expect(formatShortMonthYear("2026-08")).toBe("Aug 2026");
    expect(formatShortMonthYear("2026-09")).toBe("Sep 2026");
    expect(formatShortMonthYear("2026-08", "zh-TW")).toBe("2026年8月");
  });
});

describe("expenseWindow", () => {
  it("month range: the calendar month of today by default, and the month before as previous", () => {
    expect(expenseWindow("month", null, monthlyOn(25), [], "2026-11-21")).toEqual({
      month: "2026-11",
      current: { start: "2026-11-01", end: "2026-11-30", nextStart: "2026-12-01" },
      previous: { start: "2026-10-01", end: "2026-10-31", nextStart: "2026-11-01" },
    });
  });

  it("month range: a chosen month", () => {
    expect(expenseWindow("month", "2026-02", monthlyOn(25), [], "2026-11-21").current).toEqual({
      start: "2026-02-01",
      end: "2026-02-28",
      nextStart: "2026-03-01",
    });
  });

  it("period range: the budget period containing today by default (periodContaining with the start day)", () => {
    expect(expenseWindow("period", null, monthlyOn(25), [], "2026-11-21")).toEqual({
      month: "2026-10",
      current: { start: "2026-10-25", end: "2026-11-24", nextStart: "2026-11-25" },
      previous: { start: "2026-09-25", end: "2026-10-24", nextStart: "2026-10-25" },
    });
  });

  it("period range: a chosen month means the period starting in it", () => {
    expect(expenseWindow("period", "2026-11", monthlyOn(25), [], "2026-11-21").current).toEqual({
      start: "2026-11-25",
      end: "2026-12-24",
      nextStart: "2026-12-25",
    });
  });

  it("period range: stored budgets keep their dates, this one and the one before (David, 21 Dec)", () => {
    const before = { ...monthlyOn(20), nonworking: "before" as const, region: null };
    const stored = [
      { start: "2026-11-20", end: "2026-12-19" },
      { start: "2026-12-20", end: "2027-01-19" },
    ];
    // Sun 20 Dec would move to Fri 18 Dec under 'before'; the stored budget started on the 20th.
    expect(expenseWindow("period", null, before, [], "2026-12-21", stored)).toEqual({
      month: "2026-12",
      current: { start: "2026-12-20", end: "2027-01-19", nextStart: "2027-01-20" },
      previous: { start: "2026-11-20", end: "2026-12-19", nextStart: "2026-12-20" },
    });
    expect(expenseWindow("period", "2026-12", before, [], "2026-12-21", stored).current.start).toBe("2026-12-20");
    // A calendar month ignores them.
    expect(expenseWindow("month", null, before, [], "2026-12-21", stored).current.start).toBe("2026-12-01");
  });
});

describe("calendarWeeks", () => {
  it("lays a month out in Monday-first weeks, blank outside the window", () => {
    const weeks = calendarWeeks({ start: "2026-11-01", end: "2026-11-30", nextStart: "2026-12-01" });
    // 1 Nov 2026 is a Sunday.
    expect(weeks[0]).toEqual([null, null, null, null, null, null, "2026-11-01"]);
    expect(weeks[1][0]).toBe("2026-11-02");
    expect(weeks.at(-1)).toEqual(["2026-11-30", null, null, null, null, null, null]);
    expect(weeks.every((w) => w.length === 7)).toBe(true);
    expect(weeks.flat().filter(Boolean)).toHaveLength(30);
  });

  it("spans two months for a budget period", () => {
    const weeks = calendarWeeks({ start: "2026-10-25", end: "2026-11-24", nextStart: "2026-11-25" });
    expect(weeks.flat().filter(Boolean)).toHaveLength(31);
    expect(weeks[0][6]).toBe("2026-10-25");
  });
});

describe("formatGBPShort", () => {
  it("keeps exact pence under £100", () => {
    expect(formatGBPShort(500)).toBe("£5.00");
    expect(formatGBPShort(1750)).toBe("£17.50");
    expect(formatGBPShort(5830)).toBe("£58.30");
    expect(formatGBPShort(9999)).toBe("£99.99");
  });

  it("shows whole pounds (halves up) from £100 to £999", () => {
    expect(formatGBPShort(10000)).toBe("£100");
    expect(formatGBPShort(24000)).toBe("£240");
    expect(formatGBPShort(25049)).toBe("£250");
    expect(formatGBPShort(25050)).toBe("£251");
    expect(formatGBPShort(99949)).toBe("£999");
  });

  it("shows thousands to one decimal from £1,000, dropping a .0", () => {
    expect(formatGBPShort(99950)).toBe("£1k");
    expect(formatGBPShort(100000)).toBe("£1k");
    expect(formatGBPShort(120000)).toBe("£1.2k");
    expect(formatGBPShort(123456)).toBe("£1.2k");
    expect(formatGBPShort(1250000)).toBe("£12.5k");
    expect(formatGBPShort(2000000)).toBe("£20k");
  });
});

describe("summariseExpenses", () => {
  const current = { start: "2026-11-01", end: "2026-11-30", nextStart: "2026-12-01" };
  const previous = { start: "2026-10-01", end: "2026-10-31", nextStart: "2026-11-01" };

  it("totals the window by day and category, fund-paid included, categories largest first with whole percents", () => {
    const txns = [
      txn("2026-11-03", 1250),
      txn("2026-11-03", 500, "travel", "holiday"),
      txn("2026-11-10", 3000, "travel"),
      txn("2026-10-10", 9999),
    ];
    const s = summariseExpenses(txns, current, previous, "2026-11-21");
    expect(s.totalPence).toBe(4750);
    expect(s.byDay.get("2026-11-03")).toBe(1750);
    expect(s.byDay.has("2026-10-10")).toBe(false);
    expect(s.categories).toEqual([
      { categoryId: "travel", pence: 3500, percent: 74 },
      { categoryId: "food", pence: 1250, percent: 26 },
    ]);
  });

  it("compares with the previous window via compareToPrevious (same elapsed days)", () => {
    const txns = [txn("2026-11-02", 22000), txn("2026-10-02", 10000), txn("2026-10-30", 50000)];
    const s = summariseExpenses(txns, current, previous, "2026-11-21");
    expect(s.comparison).toMatchObject({ currentPence: 22000, previousPence: 10000, diffPence: 12000, pct: 120 });
  });

  it("has no comparison when the previous window has no expenses", () => {
    expect(summariseExpenses([txn("2026-11-02", 100)], current, previous, "2026-11-21").comparison).toBeNull();
  });
});

describe("foldCategories", () => {
  it("keeps the largest and folds the rest into one Other slice", () => {
    const shares = [
      { categoryId: "a", pence: 500, percent: 50 },
      { categoryId: "b", pence: 300, percent: 30 },
      { categoryId: "c", pence: 150, percent: 15 },
      { categoryId: "d", pence: 50, percent: 5 },
    ];
    expect(foldCategories(shares, 2, 1000)).toEqual([
      { categoryId: "a", pence: 500, percent: 50 },
      { categoryId: "b", pence: 300, percent: 30 },
      { categoryId: null, pence: 200, percent: 20 },
    ]);
  });

  it("folds even a single category past the limit, so the neutral colour always means Other", () => {
    const shares = [
      { categoryId: "a", pence: 500, percent: 63 },
      { categoryId: "b", pence: 300, percent: 38 },
    ];
    expect(foldCategories(shares, 1, 800)).toEqual([
      { categoryId: "a", pence: 500, percent: 63 },
      { categoryId: null, pence: 300, percent: 38 },
    ]);
  });

  it("leaves a short list alone", () => {
    const shares = [{ categoryId: "a", pence: 500, percent: 100 }];
    expect(foldCategories(shares, 5, 500)).toEqual(shares);
  });
});

describe("month names in Traditional Chinese", () => {
  it("formats with Intl zh-TW", async () => {
    const { formatMonth, formatMonthYear } = await import("./expenses");
    expect(formatMonth("2026-11", "zh-TW")).toBe("11月");
    expect(formatMonthYear("2026-11", "zh-TW")).toBe("2026年11月");
  });
});

describe("dayBars (B1, B4: the 3-tall bar under each past day)", () => {
  // The board's own days (B1): a normal day is the average of the days with spending, leaving out the biggest.
  const board = new Map(
    Object.entries({
      "2026-11-24": 4210, "2026-11-25": 1250, "2026-11-27": 8640, "2026-11-28": 2300, "2026-11-30": 1580,
      "2026-12-01": 95000, "2026-12-02": 3120, "2026-12-04": 6475, "2026-12-05": 3250, "2026-12-06": 12840,
      "2026-12-07": 1800, "2026-12-08": 960, "2026-12-09": 5430, "2026-12-10": 1250, "2026-12-12": 4180, "2026-12-13": 640,
    }),
  );

  it("fills each bar against 3x a normal day, as the board draws them", () => {
    const bars = dayBars(board);
    expect(bars.get("2026-11-24")).toEqual({ percent: 36, broken: false });
    expect(bars.get("2026-11-27")).toEqual({ percent: 75, broken: false });
    expect(bars.get("2026-12-09")).toEqual({ percent: 47, broken: false });
    expect(bars.get("2026-12-13")).toEqual({ percent: 6, broken: false });
  });

  it("stops a bigger day at the full bar with a break mark (£950, £128.40)", () => {
    const bars = dayBars(board);
    expect(bars.get("2026-12-01")).toEqual({ percent: 100, broken: true });
    expect(bars.get("2026-12-06")).toEqual({ percent: 100, broken: true });
  });

  it("draws no bar for a day with nothing spent or money back (+£20 is never a minus bar)", () => {
    const bars = dayBars(new Map([["2026-12-08", -2000], ["2026-12-09", 5000], ["2026-12-10", 0]]));
    expect(bars.has("2026-12-08")).toBe(false);
    expect(bars.has("2026-12-10")).toBe(false);
    expect(bars.get("2026-12-09")).toEqual({ percent: 33, broken: false });
  });

  it("one day on its own is a third of the way", () => {
    expect(dayBars(new Map([["2026-12-01", 1000]])).get("2026-12-01")).toEqual({ percent: 33, broken: false });
  });
});

describe("needsWants (B7a)", () => {
  const cats = [
    { categoryId: "housing", pence: 95000, percent: 62 },
    { categoryId: "grocery", pence: 31243, percent: 20 },
    { categoryId: "eat", pence: 13850, percent: 9 },
    { categoryId: "transport", pence: 6200, percent: 4 },
    { categoryId: "shop", pence: 5430, percent: 4 },
    { categoryId: "subs", pence: 1202, percent: 1 },
  ];
  const kinds = new Map<string, "need" | "want">([["housing", "need"], ["grocery", "need"], ["transport", "need"], ["eat", "want"], ["shop", "want"], ["subs", "want"]]);

  it("splits spending into needs and wants, each as a share of income, largest categories first", () => {
    const nw = needsWants(cats, kinds, 428623);
    expect(nw.needs).toEqual({ pence: 132443, percent: 31, guidePercent: 50, categoryIds: ["housing", "grocery", "transport"], over: false });
    expect(nw.wants).toEqual({ pence: 20482, percent: 5, guidePercent: 30, categoryIds: ["eat", "shop", "subs"], over: false });
  });

  it("is over a guide past its share, and measures against spending when there is no income", () => {
    const nw = needsWants(cats, kinds, 200000);
    expect(nw.needs.over).toBe(true);
    expect(nw.wants.over).toBe(false);
    expect(needsWants(cats, kinds, null).needs.percent).toBe(87);
  });
});

describe("where the money came from (FX4s, R135) and Analytics' scope (B7e, B7f, R136)", () => {
  const current = { start: "2026-11-24", end: "2026-12-23", nextStart: "2026-12-24" };
  const previous = { start: "2026-10-24", end: "2026-11-23", nextStart: "2026-11-24" };
  const japan: SpendSource = { kind: "trip", fundId: "f-Japan", name: "Japan" };
  const emergency: SpendSource = { kind: "fund", fundId: "f-Emergency savings", name: "Emergency savings" };
  const budget: SpendSource = { kind: "budget" };
  const s = (date: string, pence: number, categoryId: string, source: SpendSource = budget): SourcedTxn => ({
    ...txn(date, pence, categoryId, source.kind === "budget" ? null : source.fundId),
    source,
  });
  const txns = [
    s("2026-12-01", 95000, "housing"),
    s("2026-12-02", 31243, "grocery"),
    s("2026-12-05", 21240, "travel", japan),
    s("2026-12-06", 6200, "transport"),
    s("2026-12-07", 10000, "transport", emergency),
    // Last budget's
    s("2026-11-01", 95000, "housing"),
    s("2026-11-02", 27233, "grocery"),
    s("2026-11-03", 4800, "transport"),
    s("2026-11-04", 9999, "pets"),
  ];

  it("splits Spent by source: the budget, each trip, each fund, adding up to the total; empty ones left out", () => {
    expect(spentBySource(txns, current)).toEqual({
      totalPence: 163683,
      budgetPence: 132443,
      others: [
        { kind: "trip", fundId: "f-Japan", name: "Japan", pence: 21240 },
        { kind: "fund", fundId: "f-Emergency savings", name: "Emergency savings", pence: 10000 },
      ],
    });
    expect(spentBySource(txns.filter((t) => t.source.kind === "budget"), current).others).toEqual([]);
  });

  it("two funds with the same name stay two sources: they are told apart by their fund, not their name", () => {
    const a: SpendSource = { kind: "fund", fundId: "f-a", name: "Rainy day" };
    const b: SpendSource = { kind: "fund", fundId: "f-b", name: "Rainy day" };
    const both = [s("2026-12-03", 500, "eat", a), s("2026-12-04", 700, "eat", b)];
    expect(spentBySource(both, current).others).toEqual([
      { kind: "fund", fundId: "f-b", name: "Rainy day", pence: 700 },
      { kind: "fund", fundId: "f-a", name: "Rainy day", pence: 500 },
    ]);
    expect(categorySource(both, "eat", current)).toEqual({ kind: "part", pence: 1200, from: "savings" });
  });

  it("Budget only keeps what Left to spend counts: nothing paid from a trip's money or a fund", () => {
    expect(budgetOnly(txns).map((t) => t.categoryId)).toEqual(["housing", "grocery", "transport", "housing", "grocery", "transport", "pets"]);
  });

  it("each category's change since the whole last budget: more, less, same or not last time", () => {
    const changes = categoryChanges(txns, current, previous)!;
    expect(changes.get("housing")).toEqual({ kind: "same" });
    expect(changes.get("grocery")).toEqual({ kind: "more", pence: 4010 });
    expect(changes.get("travel")).toEqual({ kind: "new" });
    expect(changes.get("transport")).toEqual({ kind: "more", pence: 11400 });
    expect(changes.has("pets")).toBe(false);
    expect(categoryChanges(budgetOnly(txns), current, previous)!.get("transport")).toEqual({ kind: "more", pence: 1400 });
  });

  it("less is a change too, and the total's change is the categories' added up", () => {
    const less = [s("2026-12-01", 13850, "eat"), s("2026-11-01", 17680, "eat")];
    expect(categoryChanges(less, current, previous)!.get("eat")).toEqual({ kind: "less", pence: 3830 });
    expect(totalChange(txns, current, previous)).toEqual({ kind: "more", pence: 163683 - 137032 });
  });

  it("nothing on the first budget: no spending last time means no comparison at all", () => {
    const first = txns.filter((t) => t.date >= current.start);
    expect(categoryChanges(first, current, previous)).toBeNull();
    expect(totalChange(first, current, previous)).toBeNull();
  });

  it("a category's second line names where its money came from when it wasn't all the budget", () => {
    expect(categorySource(txns, "travel", current)).toEqual({ kind: "all", source: japan });
    expect(categorySource(txns, "transport", current)).toEqual({ kind: "part", pence: 10000, from: "savings" });
    expect(categorySource(txns, "grocery", current)).toBeNull();
    const tripPart = [s("2026-12-01", 500, "eat"), s("2026-12-02", 700, "eat", japan)];
    expect(categorySource(tripPart, "eat", current)).toEqual({ kind: "part", pence: 700, from: { trip: "Japan" } });
    const both = [s("2026-12-01", 500, "eat"), s("2026-12-02", 700, "eat", japan), s("2026-12-03", 300, "eat", emergency)];
    expect(categorySource(both, "eat", current)).toEqual({ kind: "part", pence: 1000, from: "elsewhere" });
  });
});
