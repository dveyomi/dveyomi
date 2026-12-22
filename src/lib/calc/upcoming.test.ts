import { describe, expect, it } from "vitest";
import { dueBetween, dueByDay, leftToPay, matchingPayment, type DueItem, type DueRule } from "./upcoming";

const monthly = (id: string, name: string, anchorDate: string, pence: number, extra: Partial<DueRule["rule"]> = {}): DueRule => ({
  id,
  name,
  categoryId: "cat",
  frequency: "monthly",
  rule: { frequency: "monthly", anchorDate, endDate: null, pausedUntil: null, skippedDates: [], ...extra },
  prices: [{ effectiveFrom: "2020-01-01", amountPence: pence }],
});

const december = [
  monthly("spotify", "Spotify", "2026-01-15", 1199),
  monthly("gym", "Gym", "2026-01-18", 3500),
  monthly("netflix", "Netflix", "2026-01-20", 1099),
  monthly("phone", "Phone", "2026-01-22", 2500),
  monthly("clearpay", "Clearpay", "2026-10-23", 4000, { endDate: "2027-01-23" }),
];

describe("dueBetween", () => {
  it("lists what is due from today to the end of the budget, by date", () => {
    const items = dueBetween(december, "2026-12-13", "2026-12-23", new Set());
    expect(items.map((i) => i.date)).toEqual(["2026-12-15", "2026-12-18", "2026-12-20", "2026-12-22", "2026-12-23"]);
    expect(leftToPay(items)).toEqual({ totalPence: 12298, count: 5, lastDate: "2026-12-23" });
  });

  it("lists every weekly occurrence", () => {
    const weekly: DueRule = {
      ...monthly("w", "Cleaner", "2026-12-01", 500),
      frequency: "weekly",
      rule: { frequency: "weekly", anchorDate: "2026-12-01", endDate: null, pausedUntil: null, skippedDates: [] },
    };
    const items = dueBetween([weekly], "2026-12-13", "2026-12-23", new Set());
    expect(items.map((i) => i.date)).toEqual(["2026-12-15", "2026-12-22"]);
    expect(leftToPay(items).totalPence).toBe(1000);
  });

  it("uses the price on each date", () => {
    const netflix = {
      ...december[2],
      prices: [
        { effectiveFrom: "2026-01-01", amountPence: 1099 },
        { effectiveFrom: "2026-12-19", amountPence: 1299 },
      ],
    };
    expect(dueBetween([netflix], "2026-12-13", "2026-12-23", new Set())[0].pence).toBe(1299);
  });

  it("leaves out occurrences already logged", () => {
    const items = dueBetween(december, "2026-12-13", "2026-12-23", new Set(["spotify|2026-12-15"]));
    expect(items.map((i) => i.ruleId)).not.toContain("spotify");
  });

  it("skips paused", () => {
    const paused = monthly("gym", "Gym", "2026-01-18", 3500, { pausedUntil: "2026-12-31" });
    expect(dueBetween([paused], "2026-12-13", "2026-12-23", new Set())).toEqual([]);
  });

  it("skips skipped dates", () => {
    const skipped = monthly("gym", "Gym", "2026-01-18", 3500, { skippedDates: ["2026-12-18"] });
    expect(dueBetween([skipped], "2026-12-13", "2026-12-23", new Set())).toEqual([]);
  });

  it("stops at end date", () => {
    const ending = december.map((r) => ({ ...r, rule: { ...r.rule, endDate: "2026-12-21" } }));
    const dates = dueBetween(ending, "2026-12-13", "2026-12-23", new Set()).map((i) => i.date);
    expect(dates).not.toContain("2026-12-22");
    expect(dates).not.toContain("2026-12-23");
  });
});

describe("dueByDay and leftToPay", () => {
  it("sums two payments on one day", () => {
    const two = [monthly("a", "A", "2026-01-15", 100), monthly("b", "B", "2026-01-15", 250)];
    expect(dueByDay(dueBetween(two, "2026-12-13", "2026-12-23", new Set())).get("2026-12-15")).toBe(350);
  });

  it("is empty with nothing due", () => {
    expect(leftToPay([])).toEqual({ totalPence: 0, count: 0, lastDate: null });
  });
});

describe("matchingPayment (C2n, R133): a manual expense that is a recurring payment", () => {
  const netflix: DueItem = { ruleId: "r1", name: "Netflix", categoryId: "sub", frequency: "monthly", date: "2026-12-20", pence: 1099 };
  const gym: DueItem = { ruleId: "r2", name: "Gym", categoryId: "fit", frequency: "monthly", date: "2026-12-18", pence: 3500 };
  const dues = [gym, netflix];

  it("matches the same name, in any case and spacing, due within 2 days either side", () => {
    for (const date of ["2026-12-18", "2026-12-19", "2026-12-20", "2026-12-21", "2026-12-22"]) {
      expect(matchingPayment({ name: " netflix ", amountPence: 1099, date }, dues)).toBe(netflix);
    }
  });

  it("tabs and non-breaking spaces count as spaces, as the database's check has them (0038)", () => {
    expect(matchingPayment({ name: "\tNetflix\u00a0", amountPence: 1099, date: "2026-12-20" }, dues)).toBe(netflix);
    const disney = { ...netflix, ruleId: "r3", name: "Disney\u00a0Plus" };
    expect(matchingPayment({ name: "disney \t plus", amountPence: 1099, date: "2026-12-20" }, [disney])).toBe(disney);
  });

  it("not 3 days away", () => {
    expect(matchingPayment({ name: "Netflix", amountPence: 1099, date: "2026-12-17" }, dues)).toBeNull();
    expect(matchingPayment({ name: "Netflix", amountPence: 1099, date: "2026-12-23" }, dues)).toBeNull();
  });

  it("an amount within 10% of the payment's, either way, and not past it", () => {
    expect(matchingPayment({ name: "Netflix", amountPence: 1208, date: "2026-12-20" }, dues)).toBe(netflix);
    expect(matchingPayment({ name: "Netflix", amountPence: 990, date: "2026-12-20" }, dues)).toBe(netflix);
    expect(matchingPayment({ name: "Netflix", amountPence: 1210, date: "2026-12-20" }, dues)).toBeNull();
    expect(matchingPayment({ name: "Netflix", amountPence: 988, date: "2026-12-20" }, dues)).toBeNull();
  });

  it("another name never matches, nor a missing amount", () => {
    expect(matchingPayment({ name: "Netflix UK", amountPence: 1099, date: "2026-12-20" }, dues)).toBeNull();
    expect(matchingPayment({ name: "Netflix", amountPence: null, date: "2026-12-20" }, dues)).toBeNull();
  });

  it("of two payments of one rule, the nearer date", () => {
    const weekly: DueItem[] = [
      { ...netflix, frequency: "weekly", date: "2026-12-14" },
      { ...netflix, frequency: "weekly", date: "2026-12-17" },
    ];
    expect(matchingPayment({ name: "Netflix", amountPence: 1099, date: "2026-12-16" }, weekly)?.date).toBe("2026-12-17");
  });
});
