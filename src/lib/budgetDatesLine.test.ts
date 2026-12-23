import { describe, expect, it } from "vitest";
import { monthlyOn, type PaySettings } from "@/lib/calc";
import { BANK_HOLIDAYS } from "@/test/bankHolidays";
import { nextBudgetLine, nonworkingExample } from "./budgetDatesLine";

// Calendar maths on fixed dates: nothing here is sent to the database.
const pay: PaySettings = { ...monthlyOn(24), nonworking: "before", region: "england-and-wales", overrides: { 12: 20 } };
const holidays = BANK_HOLIDAYS.filter((h) => h.region === "england-and-wales");

describe("nextBudgetLine (I6's line)", () => {
  it("I6's case: paid on the 24th, December on the 20th (a Sunday): the next budget starts Fri 18 Dec and runs to Thu 21 Jan", () => {
    expect(nextBudgetLine("2026-12-01", pay, holidays, [])).toEqual({
      start: "2026-12-18",
      end: "2027-01-21",
      startMove: { month: "2026-12", day: 20, weekday: 0 },
      endMove: { month: "2027-01", day: 24, weekday: 0 },
      nextStart: "2027-01-22",
    });
  });

  it("a stored budget keeps its dates: the next one starts the day after it", () => {
    const line = nextBudgetLine("2026-12-01", pay, holidays, [{ start: "2026-11-24", end: "2026-12-23" }]);
    expect(line.start).toBe("2026-12-24");
    expect(line.startMove).toBeNull();
    expect(line.end).toBe("2027-01-21");
  });
});

describe("nonworkingExample (I6s)", () => {
  it("the first payday from today that isn't a working day, and where each rule moves it", () => {
    expect(nonworkingExample("2026-12-01", pay, holidays)).toEqual({ date: "2026-12-20", before: "2026-12-18", after: "2026-12-21" });
  });
  it("none for the last working day, which never lands on one", () => {
    expect(nonworkingExample("2026-12-01", { ...pay, schedule: "last_working_day" }, holidays)).toBeNull();
  });
});
