import { describe, expect, it } from "vitest";
import { addDays, daysBetween } from "./dates";
import { monthlyOn, type PaySettings } from "./payday";
import { BANK_HOLIDAYS } from "@/test/bankHolidays";
import { daysLeft, periodContaining, periodStartingOn, previousPeriod, startDayLabel } from "./periods";

describe("periodContaining", () => {
  it("start day 25", () => {
    expect(periodContaining("2026-11-21", monthlyOn(25), [])).toEqual({
      start: "2026-10-25",
      end: "2026-11-24",
      nextStart: "2026-11-25",
    });
    expect(periodContaining("2026-11-25", monthlyOn(25), []).start).toBe("2026-11-25");
  });

  it("start day 31 clamps to the last day of short months", () => {
    const p = periodContaining("2027-02-15", monthlyOn(31), []);
    expect(p.start).toBe("2027-01-31");
    expect(p.nextStart).toBe("2027-02-28");
    expect(p.end).toBe("2027-02-27");
    const q = periodContaining("2027-02-28", monthlyOn(31), []);
    expect(q.start).toBe("2027-02-28");
    expect(q.nextStart).toBe("2027-03-31");
  });

  it("start day 30 in a leap year", () => {
    expect(periodContaining("2028-02-10", monthlyOn(30), []).nextStart).toBe("2028-02-29");
    expect(periodContaining("2028-02-29", monthlyOn(30), []).start).toBe("2028-02-29");
  });

  it("start day 1 is the calendar month", () => {
    expect(periodContaining("2026-12-31", monthlyOn(1), [])).toEqual({
      start: "2026-12-01",
      end: "2026-12-31",
      nextStart: "2027-01-01",
    });
  });

  it("crosses the year boundary", () => {
    const p = periodContaining("2027-01-05", monthlyOn(25), []);
    expect(p.start).toBe("2026-12-25");
    expect(p.nextStart).toBe("2027-01-25");
  });
});

describe("daysLeft", () => {
  it("counts today, minimum 1", () => {
    const p = periodContaining("2026-11-21", monthlyOn(25), []);
    expect(daysLeft(p, "2026-11-21")).toBe(4);
    expect(daysLeft(p, "2026-11-24")).toBe(1);
    expect(daysLeft(p, "2026-10-25")).toBe(31);
  });
});

describe("previousPeriod", () => {
  it("steps back one period", () => {
    const p = periodContaining("2026-11-25", monthlyOn(25), []);
    const prev = previousPeriod(p, monthlyOn(25), []);
    expect(prev.start).toBe("2026-10-25");
    expect(prev.nextStart).toBe("2026-11-25");
  });

  it("handles clamped starts", () => {
    const p = periodContaining("2027-03-31", monthlyOn(31), []);
    expect(previousPeriod(p, monthlyOn(31), [])).toEqual({
      start: "2027-02-28",
      end: "2027-03-30",
      nextStart: "2027-03-31",
    });
  });
});

describe("every date in exactly one period", () => {
  for (const startDay of [1, 25, 29, 30, 31]) {
    for (const [from, to] of [["2027-01-01", "2027-12-31"], ["2028-01-01", "2028-12-31"]]) {
      it(`start day ${startDay}, ${from.slice(0, 4)}`, () => {
        const n = daysBetween(from, to);
        let prev = periodContaining(from, monthlyOn(startDay), []);
        for (let i = 0; i <= n; i++) {
          const d = addDays(from, i);
          const p = periodContaining(d, monthlyOn(startDay), []);
          expect(p.start <= d && d <= p.end).toBe(true);
          expect(p.nextStart).toBe(addDays(p.end, 1));
          if (p.start !== prev.start) {
            expect(p.start).toBe(prev.nextStart);
            expect(prev.end).toBe(addDays(p.start, -1));
          }
          prev = p;
        }
      });
    }
  }
});

describe("every date in exactly one period, whatever the pay settings", () => {
  const settings: [string, PaySettings][] = [
    ["the 24th, day before, England", { ...monthlyOn(24), nonworking: "before", region: "england-and-wales" }],
    ["the 1st, day before, Scotland", { ...monthlyOn(1), nonworking: "before", region: "scotland" }],
    ["the 31st, day after, Northern Ireland", { ...monthlyOn(31), nonworking: "after", region: "northern-ireland" }],
    ["the 28th, day after, December on the 20th", { ...monthlyOn(28), nonworking: "after", region: "england-and-wales", overrides: { 12: 20 } }],
    ["last working day", { ...monthlyOn(1), schedule: "last_working_day", region: "england-and-wales" }],
    ["every 4 weeks, day before", { ...monthlyOn(1), schedule: "every_4_weeks", anchor: "2026-12-07", nonworking: "before", region: "scotland" }],
  ];
  it.each(settings)("%s, 2026–2027", (_, pay) => {
    let prev = periodContaining("2026-01-01", pay, BANK_HOLIDAYS);
    for (let d = "2026-01-01"; d <= "2027-12-31"; d = addDays(d, 1)) {
      const p = periodContaining(d, pay, BANK_HOLIDAYS);
      expect(p.start <= d && d <= p.end).toBe(true);
      // A month paid early makes the next budget longer (20 Dec to 27 Jan), never more than about 6 weeks.
      expect(daysBetween(p.start, p.end)).toBeLessThan(42);
      if (p.start !== prev.start) expect(p.start).toBe(prev.nextStart);
      prev = p;
    }
  });
});

describe("periodStartingOn", () => {
  it("runs from the given date to the day before the start day comes round", () => {
    // After moving from the 1st to the 15th, the next budget starts 1 Dec and ends 14 Dec.
    expect(periodStartingOn("2026-12-01", monthlyOn(15), [])).toEqual({ start: "2026-12-01", end: "2026-12-14", nextStart: "2026-12-15" });
  });

  it("is a whole period when the date is itself a start day", () => {
    expect(periodStartingOn("2026-12-01", monthlyOn(1), [])).toEqual(periodContaining("2026-12-01", monthlyOn(1), []));
    expect(periodStartingOn("2026-12-15", monthlyOn(15), [])).toEqual({ start: "2026-12-15", end: "2027-01-14", nextStart: "2027-01-15" });
  });

  it("starting the day after a start day runs to the next one", () => {
    expect(periodStartingOn("2026-12-02", monthlyOn(1), [])).toEqual({ start: "2026-12-02", end: "2026-12-31", nextStart: "2027-01-01" });
  });

  it("clamps start day 31 in February", () => {
    expect(periodStartingOn("2027-02-01", monthlyOn(31), [])).toEqual({ start: "2027-02-01", end: "2027-02-27", nextStart: "2027-02-28" });
  });
});

describe("startDayLabel", () => {
  it("is 'First day of the month' for 1 and an ordinal otherwise", () => {
    expect(startDayLabel(1)).toBe("First day of the month");
    expect([2, 3, 4, 11, 12, 13, 21, 22, 23, 31].map(startDayLabel)).toEqual([
      "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd", "23rd", "31st",
    ]);
  });
});
