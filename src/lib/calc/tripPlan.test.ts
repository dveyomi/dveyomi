import { describe, expect, it } from "vitest";
import { chartBuckets, clipStops, knownCostsPence, monthsToSave, runOutDate, stopClash, stopSpending, stopTrimmedBy, tripPace, tripPlan, splitPaidBefore, tripSavingPace, tripSpentPence } from "./tripPlan";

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

describe("tripPace (R30: running low from day 3, H3-9; used up, H3-10)", () => {
  // H3-9: £1,930 of spending money, 43 days.
  const taiwan = { potPence: 193000, days: 43 };

  it("is never Spending fast on day 1 or 2, however fast the start", () => {
    expect(tripPace({ ...taiwan, dayIndex: 1, spentPence: 150000 })).toBe("on_track");
    expect(tripPace({ ...taiwan, dayIndex: 2, spentPence: 190000 })).toBe("on_track");
  });

  it("from day 3, is Spending fast once the average a day so far would use up the pot before the end", () => {
    // The most that can be spent by day 3 at the pot's pace: £1,930 × 3 ÷ 43, rounded down (£134.65).
    const atPace = Math.floor((193000 * 3) / 43); // 13465
    expect(tripPace({ ...taiwan, dayIndex: 3, spentPence: atPace })).toBe("on_track");
    expect(tripPace({ ...taiwan, dayIndex: 3, spentPence: atPace + 1 })).toBe("spending_fast");
  });

  it("is Spending fast on H3-9's figures: £1,790 by day 30 of 43", () => {
    expect(tripPace({ ...taiwan, dayIndex: 30, spentPence: 179000 })).toBe("spending_fast");
  });

  it("clears when the pace is back under the pot", () => {
    expect(tripPace({ ...taiwan, dayIndex: 3, spentPence: 20000 })).toBe("spending_fast");
    // No more spending for a few days: the average falls back under the pot's pace.
    expect(tripPace({ ...taiwan, dayIndex: 5, spentPence: 20000 })).toBe("on_track");
  });

  it("clears when money is added to the pot", () => {
    expect(tripPace({ ...taiwan, dayIndex: 30, spentPence: 179000 })).toBe("spending_fast");
    expect(tripPace({ ...taiwan, potPence: 193000 + 70000, dayIndex: 30, spentPence: 179000 })).toBe("on_track");
  });

  it("is Used up (red) once more than the pot is spent, from any day", () => {
    expect(tripPace({ ...taiwan, dayIndex: 38, spentPence: 193000 + 8640 })).toBe("used_up");
    expect(tripPace({ ...taiwan, dayIndex: 1, spentPence: 193001 })).toBe("used_up");
    expect(tripPace({ ...taiwan, dayIndex: 38, spentPence: 193000 })).toBe("spending_fast");
  });
});

describe("a booked cost paid with a linked expense counts once (R134, FX3)", () => {
  const flights = { plannedPence: 50000, paidPence: 50000, booked: true, transactionId: "t-flights" };
  const txns = [
    { id: "t-flights", amountPence: 50000 },
    { id: "t-ramen", amountPence: 1200 },
  ];

  it("the trip's spending leaves out the expense a cost is linked to", () => {
    expect(tripSpentPence(txns, [flights])).toBe(1200);
    expect(tripSpentPence(txns, [{ ...flights, transactionId: null }])).toBe(51200);
  });

  it("a cost no longer booked doesn't hide its expense: the expense counts as spending again", () => {
    expect(tripSpentPence(txns, [{ ...flights, booked: false }])).toBe(51200);
  });

  it("a £500 cost with its linked expense takes £500 off the trip's Left, not £1,000", () => {
    const trip = { budgetPence: 200000, costs: [flights], start: "2027-04-04", end: "2027-04-18" };
    const plan = tripPlan(trip, tripSpentPence(txns, trip.costs), "2027-04-05")!;
    expect(plan.knownPence).toBe(50000);
    expect(plan.leftPence).toBe(200000 - 50000 - 1200);
  });
});

describe("a coming trip's saving pace (H2-2, H2-3)", () => {
  const base = { budgetPence: 200000, openingPence: 80000, setOn: "2026-12-13" as const, start: "2027-04-04" as const };
  it("is on track the day the budget is set, and while the pot keeps up with an even pace to the start", () => {
    expect(tripSavingPace({ ...base, savedPence: 80000, today: "2026-12-13" })).toBe("on_track");
    // 2 Feb is 51 of 112 days: an even pace has £800 + £1,200 × 51/112 = £1,346.43.
    expect(tripSavingPace({ ...base, savedPence: 135000, today: "2027-02-02" })).toBe("on_track");
  });
  it("is behind when the pot holds less than that pace", () => {
    expect(tripSavingPace({ ...base, savedPence: 110000, today: "2027-02-23" })).toBe("behind");
  });
  it("with no day the budget was set, or all of it saved, it's on track", () => {
    expect(tripSavingPace({ ...base, setOn: null, savedPence: 0, today: "2027-02-23" })).toBe("on_track");
    expect(tripSavingPace({ ...base, savedPence: 200000, today: "2027-04-03" })).toBe("on_track");
  });
  it("counts whole months to the start, as the monthly figure does", () => {
    expect(monthsToSave("2026-12-13", "2027-04-04")).toBe(4);
    expect(monthsToSave("2027-02-23", "2027-04-04")).toBe(2);
    expect(monthsToSave("2027-04-01", "2027-04-04")).toBe(1);
  });
});

describe("when the spending money runs out at the pace so far (H3-9)", () => {
  it("is today plus the whole days the money left lasts at the average a day so far", () => {
    // £1,790 over 30 days is £59.67 a day; £140 lasts 2 more days.
    expect(runOutDate({ leftPence: 14000, spentPence: 179000, daysSoFar: 30, today: "2027-01-02" })).toBe("2027-01-04");
  });
  it("is null with nothing spent yet or nothing left", () => {
    expect(runOutDate({ leftPence: 14000, spentPence: 0, daysSoFar: 3, today: "2027-01-02" })).toBeNull();
    expect(runOutDate({ leftPence: 0, spentPence: 100, daysSoFar: 3, today: "2027-01-02" })).toBeNull();
  });
});

describe("stopTrimmedBy and stopClash (H3-17): no two stops share a day", () => {
  const stops = [
    { id: "a", place: "Bangkok", startDate: "2027-03-01" as const, endDate: "2027-03-06" as const },
    { id: "b", place: "Chiang Mai", startDate: "2027-03-07" as const, endDate: "2027-03-28" as const },
  ];
  it("a new stop starting inside an earlier one and running past its end ends that one the day before", () => {
    expect(stopTrimmedBy(stops, "2027-03-20", "2027-04-02")).toEqual({ id: "b", place: "Chiang Mai", endDate: "2027-03-19" });
    expect(stopTrimmedBy(stops, "2027-03-20", "2027-03-28")).toEqual({ id: "b", place: "Chiang Mai", endDate: "2027-03-19" });
    expect(stopClash(stops, "2027-03-20", "2027-04-02")).toBeNull();
  });
  it("nothing to trim when it starts after every stop", () => {
    expect(stopTrimmedBy(stops, "2027-03-29", "2027-04-02")).toBeNull();
    expect(stopClash(stops, "2027-03-29", "2027-04-02")).toBeNull();
  });
  it("a side trip inside a stop would lose its last days: a clash, not a trim", () => {
    expect(stopTrimmedBy(stops, "2027-03-10", "2027-03-12")).toBeNull();
    expect(stopClash(stops, "2027-03-10", "2027-03-12")).toEqual(stops[1]);
  });
  it("covering a whole stop, ending inside a later one, or starting on a stop's first day clashes", () => {
    expect(stopClash(stops, "2027-02-27", "2027-03-06")).toEqual(stops[0]);
    expect(stopClash(stops, "2027-02-27", "2027-03-02")).toEqual(stops[0]);
    expect(stopClash(stops, "2027-03-07", "2027-04-02")).toEqual(stops[1]);
  });
});

describe("clipStops (H3-15): a new trip's stops follow its dates", () => {
  const bangkok = { place: "Bangkok", startDate: "2027-03-01", endDate: "2027-03-06" };
  const chiangMai = { place: "Chiang Mai", startDate: "2027-03-07", endDate: "2027-03-28" };
  it("cuts a stop to the dates and takes off one wholly outside them", () => {
    expect(clipStops([bangkok, chiangMai], "2027-03-01", "2027-03-20")).toEqual({ kept: [bangkok, { ...chiangMai, endDate: "2027-03-20" }], dropped: [] });
    expect(clipStops([bangkok, chiangMai], "2027-03-10", "2027-03-20")).toEqual({ kept: [{ ...chiangMai, startDate: "2027-03-10", endDate: "2027-03-20" }], dropped: [bangkok] });
    expect(clipStops([bangkok, chiangMai], "2027-04-01", "2027-04-10")).toEqual({ kept: [], dropped: [bangkok, chiangMai] });
  });
});

describe("splitPaidBefore (R139)", () => {
  const t = (id: string, date: string) => ({ id, date, amountPence: 100 });
  it("expenses dated before the trip starts are paid before; the start day and later are the trip's", () => {
    const { during, before } = splitPaidBefore([t("a", "2026-12-04"), t("b", "2026-12-03"), t("c", "2026-11-02"), t("d", "2026-12-10")], "2026-12-04");
    expect(during.map((x) => x.id)).toEqual(["a", "d"]);
    expect(before.map((x) => x.id)).toEqual(["b", "c"]);
  });
  it("none before: everything stays the trip's", () => {
    expect(splitPaidBefore([t("a", "2026-12-05")], "2026-12-04").before).toEqual([]);
  });
});
