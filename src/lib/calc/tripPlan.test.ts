import { describe, expect, it } from "vitest";
import { chartBuckets, knownCostsPence, monthlyToSave, stopSpending, tripPlan } from "./tripPlan";

const japan = { budgetPence: 200000, start: "2027-04-04", end: "2027-04-18" };
const flights = { plannedPence: 60000, paidPence: 50000, booked: true };

describe("knownCostsPence", () => {
  it("counts what was paid once booked, else the estimate", () => {
    expect(knownCostsPence([flights, { plannedPence: 40000, paidPence: null, booked: false }])).toBe(90000);
  });
});

describe("tripPlan", () => {
  it("before: £2,000 budget, £500 flights paid, 15 days → £100 a day", () => {
    const p = tripPlan({ ...japan, costs: [flights] }, 0, "2027-01-10")!;
    expect(p).toMatchObject({ stage: "before", days: 15, knownPence: 50000, spendingPence: 150000, perDayPence: 10000, daysLeft: 15 });
  });

  it("during: the day figure follows spending over the days left", () => {
    const p = tripPlan({ ...japan, costs: [flights] }, 60000, "2027-04-10")!;
    expect(p).toMatchObject({ stage: "during", dayIndex: 7, daysLeft: 9, leftPence: 90000, perDayPence: 10000 });
  });

  it("after: what is left over, or how far over", () => {
    expect(tripPlan({ ...japan, costs: [flights] }, 138000, "2027-04-20")).toMatchObject({ stage: "after", leftoverPence: 12000 });
    expect(tripPlan({ ...japan, costs: [flights] }, 160000, "2027-04-20")).toMatchObject({ stage: "after", leftoverPence: -10000 });
  });

  it("known costs above the budget: £0 to spend, never a negative day figure", () => {
    const p = tripPlan({ ...japan, budgetPence: 40000, costs: [flights] }, 0, "2027-01-10")!;
    expect(p).toMatchObject({ spendingPence: 0, perDayPence: 0, leftPence: -10000 });
  });

  it("is null with no budget", () => {
    expect(tripPlan({ ...japan, budgetPence: null, costs: [] }, 0, "2027-01-10")).toBeNull();
  });
});

describe("chartBuckets", () => {
  it("is days up to 6 weeks, weeks up to 4 months, months beyond", () => {
    expect(chartBuckets("2026-12-04", "2027-01-15")).toBe("day"); // Taiwan, 43 days
    expect(chartBuckets("2026-12-04", "2027-01-17")).toBe("day"); // 45 days
    expect(chartBuckets("2026-12-04", "2027-01-18")).toBe("week"); // 46 days
    expect(chartBuckets("2026-01-01", "2026-04-30")).toBe("week"); // 120 days
    expect(chartBuckets("2026-01-01", "2026-05-01")).toBe("month"); // 121 days
  });
});

describe("monthlyToSave", () => {
  it("shares what is still needed over the months until the trip, rounding up", async () => {
    const { monthlyToSave } = await import("./tripPlan");
    // £2,000 budget, £800 saved, 13 Dec → 4 Apr: Jan, Feb, Mar, Apr = 4 payments.
    expect(monthlyToSave(200000 - 80000, "2026-12-13", "2027-04-04")).toBe(30000);
    expect(monthlyToSave(100, "2026-12-13", "2026-12-20")).toBe(100);
    expect(monthlyToSave(0, "2026-12-13", "2027-04-04")).toBe(0);
    expect(monthlyToSave(-50, "2026-12-13", "2027-04-04")).toBe(0);
  });
});

describe("stopSpending", () => {
  const stops = [
    { id: "a", startDate: "2027-03-01" as const, endDate: "2027-03-06" as const },
    { id: "b", startDate: "2027-03-07" as const, endDate: "2027-03-28" as const },
  ];
  const txns = [
    { date: "2027-03-02" as const, amountPence: 3000 },
    { date: "2027-03-05" as const, amountPence: 2200 },
    { date: "2027-03-07" as const, amountPence: 4000 },
    { date: "2027-03-08" as const, amountPence: 5600 },
    { date: "2027-02-20" as const, amountPence: 900 },
  ];

  it("adds up each stop's spending by date and gives a day figure over the days so far", () => {
    const [bangkok, chiang] = stopSpending(stops, txns, "2027-03-09");
    expect(bangkok).toEqual({ id: "a", spentPence: 5200, days: 6, perDayPence: 867, now: false });
    expect(chiang).toEqual({ id: "b", spentPence: 9600, days: 3, perDayPence: 3200, now: true });
  });

  it("a stop that hasn't started has no days and no day figure", () => {
    const [, chiang] = stopSpending(stops, [], "2027-03-04");
    expect(chiang).toEqual({ id: "b", spentPence: 0, days: 0, perDayPence: null, now: false });
  });

  it("an expense on a day two stops share counts for the later stop", () => {
    const shared = [stops[0], { id: "c", startDate: "2027-03-06" as const, endDate: "2027-03-10" as const }];
    const [first, second] = stopSpending(shared, [{ date: "2027-03-06" as const, amountPence: 1000 }], "2027-03-20");
    expect(first.spentPence).toBe(0);
    expect(second.spentPence).toBe(1000);
  });
});
