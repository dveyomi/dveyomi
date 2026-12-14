import { describe, expect, it } from "vitest";
import { validateCloseCash, validateWithdrawal } from "./cash";

const base = { date: "2026-12-10", currency: "THB", localAmount: 500000, homeAmount: 11000, note: "" };

describe("validateWithdrawal", () => {
  it("accepts a withdrawal in another currency, trimming the note to null when empty", () => {
    expect(validateWithdrawal(base, "GBP")).toEqual({
      ok: true,
      input: { date: "2026-12-10", currency: "THB", localAmount: 500000, homeAmount: 11000, note: undefined },
    });
  });

  it("can be paid from a trip's money (a fund), or from the monthly budget", () => {
    const fund = "11111111-1111-4111-8111-111111111111";
    expect(validateWithdrawal({ ...base, fundId: fund }, "GBP")).toMatchObject({ ok: true, input: { fundId: fund } });
    expect(validateWithdrawal({ ...base, fundId: null }, "GBP")).toMatchObject({ ok: true, input: { fundId: null } });
    expect(validateWithdrawal({ ...base, fundId: "nope" }, "GBP")).toMatchObject({ ok: false });
    expect(validateWithdrawal(base, "GBP")).toMatchObject({ ok: true, input: { fundId: undefined } });
  });

  it("in the home currency, what you got is what you were charged", () => {
    expect(validateWithdrawal({ ...base, currency: "GBP", localAmount: 5000, homeAmount: 1 }, "GBP")).toMatchObject({
      ok: true,
      input: { localAmount: 5000, homeAmount: 5000 },
    });
  });

  it.each([
    [{ ...base, date: "10/12/2026" }, "date"],
    [{ ...base, currency: "thb" }, "currency"],
    [{ ...base, currency: "KWD" }, "currency"],
    [{ ...base, localAmount: 0 }, "localAmount"],
    [{ ...base, localAmount: 1.5 }, "localAmount"],
    [{ ...base, homeAmount: -1 }, "homeAmount"],
    [{ ...base, homeAmount: 1_000_000_001 }, "homeAmount"],
    [{ ...base, note: "x".repeat(101) }, "note"],
  ])("refuses %j on %s", (raw, field) => {
    expect(validateWithdrawal(raw, "GBP")).toMatchObject({ ok: false, field });
  });

  it("refuses something that isn't a withdrawal", () => {
    expect(validateWithdrawal(null, "GBP")).toEqual({ ok: false, error: "Fill in the withdrawal." });
  });
});

describe("validateCloseCash", () => {
  const cat = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  it("spent needs a category and ignores any amount", () => {
    expect(validateCloseCash({ currency: "THB", how: "spent", categoryId: cat, homeReceived: 5 })).toEqual({
      ok: true,
      input: { currency: "THB", how: "spent", categoryId: cat, homeReceived: null },
    });
    expect(validateCloseCash({ currency: "THB", how: "spent", categoryId: "" })).toMatchObject({ ok: false, field: "categoryId" });
  });

  it("exchanged needs what you got back (0 is fine) and a category for any loss", () => {
    expect(validateCloseCash({ currency: "THB", how: "exchanged", categoryId: cat, homeReceived: 0 })).toEqual({
      ok: true,
      input: { currency: "THB", how: "exchanged", categoryId: cat, homeReceived: 0 },
    });
    expect(validateCloseCash({ currency: "THB", how: "exchanged", categoryId: cat, homeReceived: null })).toMatchObject({ ok: false, field: "homeReceived" });
  });

  it("needs a choice", () => {
    expect(validateCloseCash({ currency: "THB", how: "lost", categoryId: cat })).toMatchObject({ ok: false, field: "how" });
  });
});
