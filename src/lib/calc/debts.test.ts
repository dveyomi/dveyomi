import { describe, expect, it } from "vitest";
import { debtLeft, debtPercent, payoffMonth } from "./debts";

describe("debtLeft", () => {
  it("is owed minus paid, never below zero", () => {
    expect(debtLeft(24000, 4000)).toBe(20000);
    expect(debtLeft(5000, 6000)).toBe(0);
    expect(debtLeft(5000, -1000)).toBe(6000);
  });
});

describe("debtPercent", () => {
  it("is the share paid, 0 to 100", () => {
    expect(debtPercent(24000, 12000)).toBe(50);
    expect(debtPercent(1200_00, 220_00)).toBeCloseTo(18.33, 1);
    expect(debtPercent(5000, 6000)).toBe(100);
    expect(debtPercent(5000, -100)).toBe(0);
  });
});

describe("payoffMonth", () => {
  it("is the month the last monthly payment lands in", () => {
    // £980 at £100 a month: 10 payments, the first next month (Jan 2027) → Oct 2027.
    expect(payoffMonth(98000, 10000, "2026-12-13")).toBe("2027-10");
    expect(payoffMonth(10000, 10000, "2026-12-13")).toBe("2027-01");
  });
  it("is null without a monthly amount or once paid off", () => {
    expect(payoffMonth(98000, null, "2026-12-13")).toBeNull();
    expect(payoffMonth(0, 10000, "2026-12-13")).toBeNull();
  });
});
