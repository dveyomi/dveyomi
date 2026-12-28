import { describe, expect, it } from "vitest";
import { monthlyOn } from "@/lib/calc";
import { checkSetup, firstBudget } from "./setup";

const ok = {
  pay: { schedule: "monthly_date", startDay: 24, anchor: null },
  currency: "GBP",
  incomePence: 428623,
  categories: [
    { name: " Grocery ", kind: "need" },
    { name: "Gifts", kind: "want" },
  ],
  fund: { name: "Emergency savings", amountPence: 40000 },
};

describe("checkSetup (A2, A3, A3b)", () => {
  it("takes the payday, currency, income, categories (names trimmed) and the fund", () => {
    const r = checkSetup(ok);
    expect(r).toEqual({ ok: true, value: { ...ok, categories: [{ name: "Grocery", kind: "need" }, { name: "Gifts", kind: "want" }] } });
  });
  it("the fund is optional, and every 4 weeks needs its payday", () => {
    expect(checkSetup({ ...ok, fund: null }).ok).toBe(true);
    expect(checkSetup({ ...ok, pay: { schedule: "every_4_weeks", startDay: 24, anchor: null } }).ok).toBe(false);
    expect(checkSetup({ ...ok, pay: { schedule: "every_4_weeks", startDay: 24, anchor: "2026-12-24" } }).ok).toBe(true);
  });
  it("refuses no income, no categories, a repeated name, a nameless fund or one over the income", () => {
    expect(checkSetup({ ...ok, incomePence: 0 })).toMatchObject({ ok: false, error: "Add how much comes in each payday." });
    expect(checkSetup({ ...ok, categories: [] })).toMatchObject({ ok: false, error: "Pick at least one category." });
    expect(checkSetup({ ...ok, categories: [{ name: "Gifts", kind: "want" }, { name: "gifts", kind: "want" }] })).toMatchObject({ ok: false });
    expect(checkSetup({ ...ok, fund: { name: " ", amountPence: 100 } })).toMatchObject({ ok: false, error: "Give the fund a name, or skip it for now." });
    expect(checkSetup({ ...ok, fund: { name: "Holiday", amountPence: 500000 } })).toMatchObject({ ok: false, error: "That's more than comes in each payday." });
    expect(checkSetup({ ...ok, currency: "XYZ" }).ok).toBe(false);
  });
});

// Calendar maths on fixed dates: nothing here is sent to the database.
describe("firstBudget (R120)", () => {
  const pay = { ...monthlyOn(24), nonworking: "before" as const };
  it("on a payday, a whole budget: Thu 24 Dec to Thu 21 Jan (Sun 24 Jan moves to Fri 22)", () => {
    expect(firstBudget("2026-12-24", pay, [])).toEqual({ start: "2026-12-24", end: "2027-01-21" });
  });
  it("between paydays, short: from today to the day before the next payday", () => {
    expect(firstBudget("2026-12-30", pay, [])).toEqual({ start: "2026-12-30", end: "2027-01-21" });
  });
});
