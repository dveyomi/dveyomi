import { describe, expect, it } from "vitest";
import { monthlyToTarget } from "./fundPlan";

describe("monthlyToTarget", () => {
  it("splits what is left over the months to go, rounded up to the pound", () => {
    // £2,000 target, £1,240 saved, 13 Dec 2026 to June 2027: 6 months, £126.67 → £127.
    expect(monthlyToTarget(200000, 124000, "2026-12-13", "2027-06-30")).toBe(12700);
  });
  it("counts at least one month for a date this month or already past", () => {
    expect(monthlyToTarget(10000, 0, "2026-12-13", "2026-12-31")).toBe(10000);
    expect(monthlyToTarget(10000, 0, "2026-12-13", "2026-11-01")).toBe(10000);
  });
  it("is null without a target or a date, or once the target is reached", () => {
    expect(monthlyToTarget(null, 0, "2026-12-13", "2027-06-30")).toBeNull();
    expect(monthlyToTarget(200000, 0, "2026-12-13", null)).toBeNull();
    expect(monthlyToTarget(200000, 200000, "2026-12-13", "2027-06-30")).toBeNull();
  });
});
