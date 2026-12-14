import { describe, expect, it } from "vitest";
import { averagePerDay, comparePerDay, paidSplit, shortTripRange, tripDaysSoFar } from "./tripFacts";

describe("averagePerDay", () => {
  it("is the total spent over the total days, rounded to the penny", () => {
    // Paris £486.20 over 5 days and Barcelona £352.75 over 4: £838.95 / 9 = £93.22
    expect(averagePerDay([{ spentPence: 48620, days: 5 }, { spentPence: 35275, days: 4 }])).toBe(9322);
  });
  it("is null with no trips or no days", () => {
    expect(averagePerDay([])).toBeNull();
    expect(averagePerDay([{ spentPence: 500, days: 0 }])).toBeNull();
  });
});

describe("tripDaysSoFar", () => {
  it("counts today while the trip runs", () => {
    expect(tripDaysSoFar({ start: "2026-12-04", end: "2027-01-15" }, "2026-12-13")).toBe(10);
  });
  it("is the whole trip once it has ended, and 0 before it starts", () => {
    expect(tripDaysSoFar({ start: "2026-08-10", end: "2026-08-14" }, "2026-12-13")).toBe(5);
    expect(tripDaysSoFar({ start: "2027-04-04", end: "2027-04-18" }, "2026-12-13")).toBe(0);
  });
});

describe("comparePerDay", () => {
  it("says how much less a day this trip cost than the others", () => {
    expect(comparePerDay(5469, 9200)).toEqual({ direction: "less", diffPence: 3731 });
  });
  it("says more, or about the same within 50p", () => {
    expect(comparePerDay(9800, 9200)).toEqual({ direction: "more", diffPence: 600 });
    expect(comparePerDay(9230, 9200)).toEqual({ direction: "same", diffPence: 30 });
  });
});

describe("paidSplit", () => {
  it("splits card and cash with whole percentages that add up to 100", () => {
    const s = paidSplit([
      { amountPence: 20016, paidWith: "card" },
      { amountPence: 11224, paidWith: "cash" },
    ]);
    expect(s).toEqual({ cardPence: 20016, cashPence: 11224, cardPercent: 64, cashPercent: 36 });
  });
  it("is all zeros with nothing spent", () => {
    expect(paidSplit([])).toEqual({ cardPence: 0, cashPence: 0, cardPercent: 0, cashPercent: 0 });
  });
});

describe("shortTripRange", () => {
  it("drops the year for a list row (board J03)", () => {
    expect(shortTripRange("2027-04-04", "2027-04-18")).toBe("4–18 Apr");
    expect(shortTripRange("2026-12-04", "2027-01-15")).toBe("4 Dec – 15 Jan");
    expect(shortTripRange("2027-05-20", "2027-05-20")).toBe("20 May");
  });
  it("uses the Chinese day and month in zh-TW", () => {
    expect(shortTripRange("2027-04-04", "2027-04-18", "zh-TW")).toBe("4月4日 – 4月18日");
  });
});
