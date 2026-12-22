import { describe, expect, it } from "vitest";
import { carriedPence, dailyAllowance, leftOverFromLast, heldBack, withLastToSavings, pace, summarise, type Bill, type PeriodBudget, type Txn } from "./budget";
import type { Period } from "./periods";

const period: Period = { start: "2026-11-01", end: "2026-11-30", nextStart: "2026-12-01" };

function budget(over: Partial<PeriodBudget> = {}): PeriodBudget {
  return { incomePence: 600000, savingsPence: 0, unassignedCarryPence: 0, allocations: [], ...over };
}

function txn(over: Partial<Txn> = {}): Txn {
  return { id: "t1", amountPence: 1000, date: "2026-11-10", categoryId: "c1", fundId: null, ...over };
}

describe("summarise", () => {
  it("returns null when there is no budget", () => {
    expect(summarise(null, [], period, "2026-11-21")).toBeNull();
  });

  it("reproduces the reference figure", () => {
    const s = summarise(budget(), [txn({ amountPence: 169822 })], period, "2026-11-26")!;
    expect(s.poolPence).toBe(600000);
    expect(s.spentPence).toBe(169822);
    expect(s.leftToSpendPence).toBe(430178);
    expect(s.essentialsPence).toBe(0);
    expect(s.daysLeft).toBe(5);
    expect(s.safeToSpendPerDayPence).toBe(86036);
  });

  it("floors an overspent need at zero for essentials", () => {
    const b = budget({
      incomePence: 200000,
      allocations: [
        { categoryId: "rent", kind: "need", amountPence: 100000 },
        { categoryId: "fun", kind: "want", amountPence: 100000 },
      ],
    });
    const s = summarise(b, [txn({ categoryId: "rent", amountPence: 120000 })], period, "2026-11-21")!;
    expect(s.essentialsPence).toBe(0);
    expect(s.leftToSpendPence).toBe(80000);
    expect(s.safeToSpendPerDayPence).toBe(8000);
    const rent = s.categories.find((c) => c.categoryId === "rent")!;
    expect(rent.leftPence).toBe(-20000);
    expect(rent.overPence).toBe(20000);
  });

  it("ignores fund-paid transactions everywhere", () => {
    const b = budget({ allocations: [{ categoryId: "c1", kind: "want", amountPence: 10000 }] });
    const s = summarise(b, [txn({ amountPence: 2000 }), txn({ id: "t2", fundId: "f1", amountPence: 5000 })], period, "2026-11-21")!;
    expect(s.spentPence).toBe(2000);
    expect(s.leftToSpendPence).toBe(598000);
    expect(s.categories.find((c) => c.categoryId === "c1")!.spentPence).toBe(2000);
  });

  it("ignores transactions outside the period", () => {
    const s = summarise(budget(), [txn({ date: "2026-10-31" }), txn({ id: "t2", date: "2026-12-01" })], period, "2026-11-21")!;
    expect(s.spentPence).toBe(0);
    expect(s.categories).toEqual([]);
  });

  it("reports over-allocation without clamping categories or the pool", () => {
    const b = budget({
      incomePence: 100000,
      allocations: [
        { categoryId: "a", kind: "need", amountPence: 90000 },
        { categoryId: "b", kind: "want", amountPence: 60000 },
      ],
    });
    const s = summarise(b, [], period, "2026-11-21")!;
    expect(s.poolPence).toBe(100000);
    expect(s.overAllocatedPence).toBe(50000);
    expect(s.unallocatedPence).toBe(0);
    expect(s.categories.map((c) => c.leftPence)).toEqual([90000, 60000]);
  });

  it("reports unallocated pool", () => {
    const b = budget({ incomePence: 100000, savingsPence: 10000, allocations: [{ categoryId: "a", kind: "need", amountPence: 30000 }] });
    const s = summarise(b, [], period, "2026-11-21")!;
    expect(s.poolPence).toBe(90000);
    expect(s.unallocatedPence).toBe(60000);
    expect(s.overAllocatedPence).toBe(0);
  });

  it("flags spending in an unallocated category as noBudget", () => {
    const s = summarise(budget(), [txn({ categoryId: "mystery", amountPence: 700 })], period, "2026-11-21")!;
    expect(s.categories).toEqual([
      { categoryId: "mystery", kind: null, allocatedPence: 0, spentPence: 700, leftPence: -700, overPence: 700, noBudget: true },
    ]);
  });

  it("adds unassigned carry to left to spend", () => {
    const base = summarise(budget(), [], period, "2026-11-21")!;
    const carry = summarise(budget({ unassignedCarryPence: 3000 }), [], period, "2026-11-21")!;
    expect(carry.leftToSpendPence - base.leftToSpendPence).toBe(3000);
    expect(carry.poolPence).toBe(base.poolPence);
  });

  it("is on track with a budget and no transactions", () => {
    const s = summarise(budget(), [], period, "2026-11-21")!;
    expect(s.status).toBe("on_track");
    expect(s.spentPence).toBe(0);
  });

  it("is spending fast when wants run well ahead of the period", () => {
    const b = budget({
      incomePence: 100000,
      allocations: [{ categoryId: "fun", kind: "want", amountPence: 10000 }],
    });
    // 6 of 30 days elapsed (20%), wants 80% spent
    const s = summarise(b, [txn({ categoryId: "fun", amountPence: 8000, date: "2026-11-03" })], period, "2026-11-06")!;
    expect(s.status).toBe("spending_fast");
  });

  it("is on track when wants are within pace tolerance", () => {
    const b = budget({
      incomePence: 100000,
      allocations: [{ categoryId: "fun", kind: "want", amountPence: 10000 }],
    });
    const s = summarise(b, [txn({ categoryId: "fun", amountPence: 2500, date: "2026-11-03" })], period, "2026-11-06")!;
    expect(s.status).toBe("on_track");
  });

  it("is out of budget when more than the budget is spent, and shows £0.00 a day", () => {
    const s = summarise(budget({ incomePence: 10000 }), [txn({ amountPence: 20000 })], period, "2026-11-21")!;
    expect(s.freeToSpendPence).toBeLessThan(0);
    expect(s.safeToSpendPerDayPence).toBe(0);
    expect(s.status).toBe("out_of_budget");
  });

  describe("stricter status rule", () => {
    const needBudget = (over: Partial<PeriodBudget> = {}) =>
      budget({ allocations: [{ categoryId: "rent", kind: "need", amountPence: 50000 }], ...over });

    it("is spending fast when a need is overspent but safe to spend is still positive", () => {
      const s = summarise(needBudget(), [txn({ categoryId: "rent", amountPence: 70000 })], period, "2026-11-21")!;
      expect(s.safeToSpendPerDayPence).toBeGreaterThan(0);
      expect(s.categories[0].overPence).toBe(20000);
      expect(s.status).toBe("spending_fast");
    });

    it("is spending fast when a want is overspent", () => {
      const b = budget({ allocations: [{ categoryId: "fun", kind: "want", amountPence: 10000 }] });
      const s = summarise(b, [txn({ categoryId: "fun", amountPence: 10100, date: "2026-11-20" })], period, "2026-11-21")!;
      expect(s.status).toBe("spending_fast");
    });

    it("is spending fast when allocations exceed the spending money, with no spending", () => {
      const b = budget({ incomePence: 100000, allocations: [{ categoryId: "fun", kind: "want", amountPence: 120000 }] });
      const s = summarise(b, [], period, "2026-11-21")!;
      expect(s.overAllocatedPence).toBeGreaterThan(0);
      expect(s.status).toBe("spending_fast");
    });

    it("stays on track when only unallocated (no budget yet) spending exists", () => {
      const s = summarise(needBudget(), [txn({ categoryId: "mystery", amountPence: 700 })], period, "2026-11-21")!;
      expect(s.categories.find((c) => c.categoryId === "mystery")!.overPence).toBe(700);
      expect(s.status).toBe("on_track");
    });

    it("is out of budget, not spending fast, when free to spend is below zero with an overspent category", () => {
      const b = budget({ incomePence: 10000, allocations: [{ categoryId: "rent", kind: "need", amountPence: 5000 }] });
      const s = summarise(b, [txn({ categoryId: "rent", amountPence: 20000 })], period, "2026-11-21")!;
      expect(s.freeToSpendPence).toBeLessThan(0);
      expect(s.status).toBe("out_of_budget");
    });
  });
});

describe("after a cover from savings (D13)", () => {
  // £2,500 to spend, all given out; Eating out went £70.60 over and a cover took £70.60 from savings:
  // its allocation rose by £70.60 and the money sits in the carry as a 'from_fund' adjustment.
  const covered = (): PeriodBudget => ({
    incomePence: 300000,
    savingsPence: 50000,
    unassignedCarryPence: 7060,
    allocations: [
      { categoryId: "grocery", kind: "need", amountPence: 234000 },
      { categoryId: "eating", kind: "need", amountPence: 16000 + 7060 },
    ],
  });
  const spent = [txn({ categoryId: "eating", amountPence: 23060, date: "2026-11-10" })];

  it("counts the £70.60 from savings as money the categories can hold: not over-allocated, not Spending fast", () => {
    const s = summarise(covered(), spent, period, "2026-11-15")!;
    expect(s.overAllocatedPence).toBe(0);
    expect(s.unallocatedPence).toBe(0);
    expect(s.categories.find((c) => c.categoryId === "eating")!.overPence).toBe(0);
    expect(s.status).toBe("on_track");
  });

  it("keeps Left to spend as it was: the money is counted once", () => {
    expect(summarise(covered(), spent, period, "2026-11-15")!.leftToSpendPence).toBe(250000 + 7060 - 23060);
  });
});

describe("after a leftover is carried in (D9 → D8 → D1c)", () => {
  // £2,500 to spend plus £373.83 carried in from the last budget; D8 gave every pound a job, so the
  // categories hold £2,873.83: D8's spending money (income − savings + leftover + from savings).
  const carried = (carryPence: number, allocatedPence: number): PeriodBudget => ({
    incomePence: 300000,
    savingsPence: 50000,
    unassignedCarryPence: carryPence,
    allocations: [
      { categoryId: "grocery", kind: "need", amountPence: allocatedPence - 20000 },
      { categoryId: "eating", kind: "want", amountPence: 20000 },
    ],
  });

  it("is not over-allocated and reads On track when the categories hold the pool plus the carry", () => {
    const s = summarise(carried(37383, 287383), [], period, "2026-11-01")!;
    expect(s.overAllocatedPence).toBe(0);
    expect(s.unallocatedPence).toBe(0);
    expect(s.status).toBe("on_track");
  });

  it("is over-allocated by what the categories hold past the pool plus the carry", () => {
    expect(summarise(carried(37383, 287383 + 500), [], period, "2026-11-01")!.overAllocatedPence).toBe(500);
  });

  it("a carry below zero (the last budget went over) lowers what the categories can hold", () => {
    expect(summarise(carried(-10000, 250000), [], period, "2026-11-01")!.overAllocatedPence).toBe(10000);
  });
});

describe("pace", () => {
  const p30: Period = { start: "2026-11-24", end: "2026-12-23", nextStart: "2026-12-24" };
  const s = (over: Partial<import("./budget").BudgetSummary>) =>
    ({ poolPence: 428623, spentPence: 179203, daysLeft: 12, ...over }) as import("./budget").BudgetSummary;

  it("compares spending with even spending so far, counting today as passed", () => {
    expect(pace(s({}), p30)).toEqual({ elapsedShare: 19 / 30, underPacePence: 92258 });
  });

  it("is ahead of pace (negative) when spending runs faster than time", () => {
    expect(pace(s({ spentPence: 321467 }), p30).underPacePence).toBe(271461 - 321467);
  });

  it("puts the first day at 1/30 and the last at the end", () => {
    expect(pace(s({ daysLeft: 30 }), p30).elapsedShare).toBe(1 / 30);
    expect(pace(s({ daysLeft: 1 }), p30).elapsedShare).toBe(1);
  });

  it("handles a £0 pool without dividing by zero", () => {
    expect(pace(s({ poolPence: 0, spentPence: 0 }), p30)).toEqual({ elapsedShare: 19 / 30, underPacePence: 0 });
  });
});

describe("heldBack (R4, option 3)", () => {
  it("holds back what is left in each need category and bills in want categories (D1)", () => {
    expect(
      heldBack([
        { kind: "need", leftPence: 0, billsDuePence: 0 }, // Housing, rent paid
        { kind: "need", leftPence: 8757, billsDuePence: 0 }, // Grocery
        { kind: "need", leftPence: 5800, billsDuePence: 0 }, // Transport
        { kind: "want", leftPence: 4798, billsDuePence: 4798 }, // Subscription
        { kind: "want", leftPence: 4000, billsDuePence: 7500 },
        { kind: "want", leftPence: 2150, billsDuePence: 0 },
      ]),
    ).toEqual({ essentialsPence: 14557, wantBillsPence: 12298 });
  });

  it("holds a need bill once: the larger of money left and bills due", () => {
    expect(heldBack([{ kind: "need", leftPence: 95000, billsDuePence: 95000 }])).toEqual({ essentialsPence: 95000, wantBillsPence: 0 });
    expect(heldBack([{ kind: "need", leftPence: 20000, billsDuePence: 95000 }])).toEqual({ essentialsPence: 95000, wantBillsPence: 0 });
  });

  it("never holds back an overspent need's negative money left", () => {
    expect(heldBack([{ kind: "need", leftPence: -5000, billsDuePence: 0 }])).toEqual({ essentialsPence: 0, wantBillsPence: 0 });
  });

  it("holds nothing back for a category with no budget, but its bills count as want bills", () => {
    expect(heldBack([{ kind: null, leftPence: -700, billsDuePence: 1099 }])).toEqual({ essentialsPence: 0, wantBillsPence: 1099 });
  });
});

describe("dailyAllowance (R4, option 3)", () => {
  it("D1, D1i: (£2,356.98 − £145.57 − £122.98) ÷ 11 = £189.86", () => {
    expect(dailyAllowance(235698, 14557, 12298, 11)).toEqual({ perDayPence: 18986, freePence: 208843, belowZero: false });
  });

  it("D1b, D1c: (£4,260.06 − £1,470.00 − £122.98) ÷ 31 = £86.03", () => {
    expect(dailyAllowance(426006, 147000, 12298, 31).perDayPence).toBe(8603);
  });

  it("E4, no bills: (£2,356.98 − £145.57) ÷ 11 = £201.04", () => {
    expect(dailyAllowance(235698, 14557, 0, 11).perDayPence).toBe(20104);
  });

  it("on the last day of a budget, all that is free is for today", () => {
    expect(dailyAllowance(5000, 0, 0, 1).perDayPence).toBe(5000);
  });

  it("shows £0.00 a day when essentials and bills are more than left to spend", () => {
    expect(dailyAllowance(10000, 8000, 5000, 4)).toEqual({ perDayPence: 0, freePence: -3000, belowZero: true });
  });

  it("is £0.00 and not below zero when exactly nothing is free", () => {
    expect(dailyAllowance(10000, 10000, 0, 4)).toEqual({ perDayPence: 0, freePence: 0, belowZero: false });
  });
});

describe("summarise with bills (D1)", () => {
  // D1: budget 24 Nov – 23 Dec, today 13 Dec (11 days left, today included); £1,529.25 spent of £3,886.23.
  const d1: Period = { start: "2026-11-24", end: "2026-12-23", nextStart: "2026-12-24" };
  const today = "2026-12-13";
  const spent: [string, number][] = [
    ["housing", 95000],
    ["grocery", 31243],
    ["eating", 13850],
    ["transport", 6200],
    ["shopping", 5430],
    ["subs", 1202],
  ];
  const d1Budget = (eatingKind: "need" | "want"): PeriodBudget => ({
    incomePence: 388623,
    savingsPence: 0,
    unassignedCarryPence: 0,
    allocations: [
      { categoryId: "housing", kind: "need", amountPence: 95000 },
      { categoryId: "grocery", kind: "need", amountPence: 40000 },
      { categoryId: "eating", kind: eatingKind, amountPence: 16000 },
      { categoryId: "transport", kind: "need", amountPence: 12000 },
      { categoryId: "shopping", kind: "want", amountPence: 12000 },
      { categoryId: "health", kind: "want", amountPence: 4000 },
      { categoryId: "subs", kind: "want", amountPence: 6000 },
    ],
  });
  const d1Txns: Txn[] = spent.map(([categoryId, amountPence], i) => ({ id: `t${i}`, amountPence, date: "2026-12-01", categoryId, fundId: null }));
  const bills: Bill[] = [
    { categoryId: "subs", date: "2026-12-15", pence: 1199 },
    { categoryId: "subs", date: "2026-12-20", pence: 1099 },
    { categoryId: "subs", date: "2026-12-21", pence: 2500 },
    { categoryId: "health", date: "2026-12-18", pence: 4000 },
    { categoryId: "shopping", date: "2026-12-23", pence: 3500 },
  ];

  it("holds back essentials and want bills: £189.86 a day", () => {
    const s = summarise(d1Budget("want"), d1Txns, d1, today, bills)!;
    expect(s.leftToSpendPence).toBe(235698);
    expect(s.essentialsPence).toBe(14557);
    expect(s.billsDuePence).toBe(12298);
    expect(s.billsDueCount).toBe(5);
    expect(s.billsDueLastDate).toBe("2026-12-23");
    expect(s.freeToSpendPence).toBe(208843);
    expect(s.daysLeft).toBe(11);
    expect(s.safeToSpendPerDayPence).toBe(18986);
    expect(s.essentials).toEqual([
      { categoryId: "grocery", pence: 8757 },
      { categoryId: "transport", pence: 5800 },
      { categoryId: "housing", pence: 0 },
    ]);
    expect(s.status).not.toBe("out_of_budget");
  });

  it("E4, no bills set up: £201.04 a day", () => {
    const s = summarise(d1Budget("want"), d1Txns, d1, today)!;
    expect(s.billsDuePence).toBe(0);
    expect(s.billsDueCount).toBe(0);
    expect(s.billsDueLastDate).toBeNull();
    expect(s.safeToSpendPerDayPence).toBe(20104);
  });

  it("switching a category from want to need moves its money left into essentials", () => {
    const before = summarise(d1Budget("want"), d1Txns, d1, today, bills)!;
    const after = summarise(d1Budget("need"), d1Txns, d1, today, bills)!;
    expect(after.essentialsPence - before.essentialsPence).toBe(2150);
    expect(after.safeToSpendPerDayPence).toBe(18790); // (235698 − 16707 − 12298) ÷ 11
  });

  it("holds a need category's rent once (D1b: Housing holds back £950)", () => {
    const b: PeriodBudget = { incomePence: 500000, savingsPence: 0, unassignedCarryPence: 0, allocations: [{ categoryId: "housing", kind: "need", amountPence: 95000 }] };
    const s = summarise(b, [], d1, today, [{ categoryId: "housing", date: "2026-12-20", pence: 95000 }])!;
    expect(s.essentialsPence).toBe(95000);
    expect(s.billsDuePence).toBe(0);
    expect(s.freeToSpendPence).toBe(405000);
  });

  it("only counts bills due from today to the end of the budget", () => {
    const s = summarise(d1Budget("want"), d1Txns, d1, today, [
      { categoryId: "subs", date: "2026-12-12", pence: 999 },
      { categoryId: "subs", date: "2026-12-13", pence: 100 },
      { categoryId: "subs", date: "2026-12-24", pence: 999 },
    ])!;
    expect(s.billsDuePence).toBe(100);
    expect(s.billsDueCount).toBe(1);
  });

  it("is Tight (amber), not over budget, and shows £0.00 a day when essentials and bills are more than left to spend (R12)", () => {
    const b: PeriodBudget = { incomePence: 10000, savingsPence: 0, unassignedCarryPence: 0, allocations: [{ categoryId: "rent", kind: "need", amountPence: 8000 }] };
    const s = summarise(b, [], d1, "2026-12-20", [{ categoryId: "subs", date: "2026-12-21", pence: 5000 }])!;
    expect(s.freeToSpendPence).toBe(-3000);
    expect(s.leftToSpendPence).toBe(10000);
    expect(s.safeToSpendPerDayPence).toBe(0);
    expect(s.status).toBe("tight");
  });

  it("is Tight with some spending, as long as nothing is spent past a limit (R12)", () => {
    const b: PeriodBudget = { incomePence: 10000, savingsPence: 0, unassignedCarryPence: 0, allocations: [{ categoryId: "rent", kind: "need", amountPence: 8000 }] };
    const s = summarise(b, [txn({ categoryId: "rent", amountPence: 2000, date: "2026-12-19" })], d1, "2026-12-20", [{ categoryId: "subs", date: "2026-12-21", pence: 5000 }])!;
    expect(s.leftToSpendPence).toBe(8000);
    expect(s.freeToSpendPence).toBeLessThan(0);
    expect(s.status).toBe("tight");
  });

  it("is Tight rather than Spending fast when wants run ahead and the bills don't fit", () => {
    const b: PeriodBudget = { incomePence: 10000, savingsPence: 0, unassignedCarryPence: 0, allocations: [{ categoryId: "fun", kind: "want", amountPence: 4000 }] };
    const s = summarise(b, [txn({ categoryId: "fun", amountPence: 3900, date: "2026-11-25" })], d1, "2026-11-26", [{ categoryId: "subs", date: "2026-12-21", pence: 6200 }])!;
    expect(s.freeToSpendPence).toBeLessThan(0);
    expect(s.status).toBe("tight");
  });

  it("stays Spending fast, not Tight, when a category is over its limit (its row is the red one)", () => {
    const b: PeriodBudget = { incomePence: 10000, savingsPence: 0, unassignedCarryPence: 0, allocations: [{ categoryId: "fun", kind: "want", amountPence: 2000 }] };
    const s = summarise(b, [txn({ categoryId: "fun", amountPence: 3000, date: "2026-12-19" })], d1, "2026-12-20", [{ categoryId: "subs", date: "2026-12-21", pence: 9000 }])!;
    expect(s.leftToSpendPence).toBe(7000);
    expect(s.freeToSpendPence).toBeLessThan(0);
    expect(s.status).toBe("spending_fast");
  });

  it("is over budget (red) only when money is spent past the budget: left to spend below zero (R12, D10)", () => {
    const b: PeriodBudget = { incomePence: 10000, savingsPence: 0, unassignedCarryPence: 0, allocations: [{ categoryId: "fun", kind: "want", amountPence: 10000 }] };
    const at = summarise(b, [txn({ categoryId: "fun", amountPence: 10000, date: "2026-12-19" })], d1, "2026-12-20")!;
    expect(at.leftToSpendPence).toBe(0);
    expect(at.status).not.toBe("out_of_budget");
    const past = summarise(b, [txn({ categoryId: "fun", amountPence: 10001, date: "2026-12-19" })], d1, "2026-12-20")!;
    expect(past.status).toBe("out_of_budget");
  });
});

describe("carriedPence (D8's Left over row)", () => {
  it("is what came into this budget besides income less savings: the £373.83 carried over", () => {
    const s = summarise(budget({ incomePence: 428623, savingsPence: 40000, unassignedCarryPence: 37383 }), [txn({ amountPence: 5000 })], period, "2026-11-10")!;
    expect(carriedPence(s)).toBe(37383);
  });

  it("is nothing when nothing was carried, and below zero after an overspend came off it", () => {
    expect(carriedPence(summarise(budget(), [txn()], period, "2026-11-10")!)).toBe(0);
    expect(carriedPence(summarise(budget({ unassignedCarryPence: -2000 }), [], period, "2026-11-10")!)).toBe(-2000);
  });
});

describe("leftOverFromLast (D8's From your last budget)", () => {
  it("leaves out money moved in from savings: £70.60 from savings is not left over from the last budget", () => {
    const s = summarise(budget({ unassignedCarryPence: 7060 }), [], period, "2026-11-10")!;
    expect(leftOverFromLast(s, 7060)).toBe(0);
  });

  it("keeps a real carry beside it", () => {
    const s = summarise(budget({ unassignedCarryPence: 37383 + 7060 }), [], period, "2026-11-10")!;
    expect(leftOverFromLast(s, 7060)).toBe(37383);
  });

  it("adds back money moved out to savings mid-budget: £50 to savings is not the last budget going over (D8s)", () => {
    const s = summarise(budget({ unassignedCarryPence: 37383 - 5000 }), [], period, "2026-11-10")!;
    expect(leftOverFromLast(s, 0, 5000)).toBe(37383);
    const none = summarise(budget({ unassignedCarryPence: -5000 }), [], period, "2026-11-10")!;
    expect(leftOverFromLast(none, 0, 5000)).toBe(0);
  });
});

describe("withLastToSavings (D8s: money moved to savings in the last budget)", () => {
  const emergency = { name: "Emergency savings", amountPence: 5000 };
  it("when the last budget's result was carried in, its £50 to savings shows on its own and Left over reads as before it", () => {
    // The last budget left £323.83 after £50 went to savings: D8 reads Left over £373.83, To savings − £50.00.
    expect(withLastToSavings(32383, [emergency], [])).toEqual({ leftoverPence: 37383, toSavings: [emergency] });
  });

  it("keeps this budget's own moves after the last budget's, and the total never changes", () => {
    const holiday = { name: "Holiday", amountPence: 2000 };
    const out = withLastToSavings(32383, [emergency], [holiday]);
    expect(out.toSavings).toEqual([emergency, holiday]);
    expect(out.leftoverPence - out.toSavings.reduce((s, t) => s + t.amountPence, 0)).toBe(32383 - 2000);
  });

  it("when nothing was carried in (the result went to a fund, or it went over), the last budget's moves aren't this one's", () => {
    expect(withLastToSavings(0, [emergency], [])).toEqual({ leftoverPence: 0, toSavings: [] });
    expect(withLastToSavings(-8420, [emergency], [])).toEqual({ leftoverPence: -8420, toSavings: [] });
  });
});
