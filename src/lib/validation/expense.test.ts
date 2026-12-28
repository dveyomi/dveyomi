import { describe, expect, it } from "vitest";
import { DEFAULT_I18N } from "@/i18n/format";
import { enGB } from "@/i18n/messages/en-GB";
import { amountRequiredError } from "./common";
import { isIsoDate, validateExpense } from "./expense";

const TODAY = "2026-11-21";

const GROCERIES = "11111111-1111-4111-8111-111111111111";
const HOLIDAY = "22222222-2222-4222-8222-222222222222";
const valid = {
  name: " Tesco ",
  amountPence: 1250,
  date: "2026-11-21",
  category: { id: GROCERIES },
  fundId: null,
  accountLabel: "",
  notes: "  ",
};

describe("isIsoDate", () => {
  it("accepts real calendar dates as YYYY-MM-DD", () => {
    expect(isIsoDate("2026-11-21")).toBe(true);
    expect(isIsoDate("2028-02-29")).toBe(true);
  });

  it.each(["2026-02-30", "2026-13-01", "2026-1-01", "21/11/2026", "", "2026-11-21T00:00:00Z", null, 20261121])(
    "refuses %s",
    (v) => {
      expect(isIsoDate(v)).toBe(false);
    },
  );
});

describe("validateExpense", () => {
  it("trims the name and drops empty optional text", () => {
    expect(validateExpense(valid, TODAY)).toEqual({
      ok: true,
      input: { name: "Tesco", amountPence: 1250, date: "2026-11-21", category: { id: GROCERIES }, fundId: null },
    });
  });

  it("keeps a fund, an account label and notes (trimmed)", () => {
    const checked = validateExpense({ ...valid, fundId: HOLIDAY, accountLabel: " Monzo ", notes: " Flights " }, TODAY);
    expect(checked).toMatchObject({ ok: true, input: { fundId: HOLIDAY, accountLabel: "Monzo", notes: "Flights" } });
  });

  it("accepts a new category by name and kind (trimmed)", () => {
    const checked = validateExpense({ ...valid, category: { name: " Gifts ", kind: "want" } }, TODAY);
    expect(checked).toMatchObject({ ok: true, input: { category: { name: "Gifts", kind: "want" } } });
  });

  it.each([
    ["no amount", { amountPence: Number.NaN }, "amount"],
    ["a zero amount", { amountPence: 0 }, "amount"],
    ["a fractional amount", { amountPence: 12.5 }, "amount"],
    ["an amount over £10m", { amountPence: 1_000_000_001 }, "amount"],
    ["an empty name", { name: "   " }, "name"],
    ["a name over 100 characters", { name: "x".repeat(101) }, "name"],
    ["no category", { category: null }, "category"],
    ["a malformed category id", { category: { id: "x" } }, "category"],
    ["a new category with no name", { category: { name: " ", kind: "need" } }, "newCategory"],
    ["a new category name over 50 characters", { category: { name: "x".repeat(51), kind: "need" } }, "newCategory"],
    ["a new category with no kind", { category: { name: "Gifts" } }, "newCategory"],
    ["an invalid date", { date: "2026-02-30" }, "date"],
    ["a date more than 10 years ago", { date: "2016-11-20" }, "date"],
    ["a date more than a year ahead", { date: "2027-11-22" }, "date"],
    ["a malformed fund id", { fundId: "x" }, "fund"],
    ["an account label over 50 characters", { accountLabel: "x".repeat(51) }, "accountLabel"],
    ["notes over 500 characters", { notes: "x".repeat(501) }, "notes"],
  ])("refuses %s, naming the field", (_, over, field) => {
    const checked = validateExpense({ ...valid, ...over }, TODAY);
    expect(checked).toEqual({ ok: false, error: expect.any(String), field });
  });

  it("refuses something that isn't an expense", () => {
    expect(validateExpense(null, TODAY)).toEqual({ ok: false, error: expect.any(String) });
  });

  it("accepts dates from 10 years back to a year ahead of today", () => {
    expect(validateExpense({ ...valid, date: "2016-11-21" }, TODAY).ok).toBe(true);
    expect(validateExpense({ ...valid, date: "2027-11-21" }, TODAY).ok).toBe(true);
  });

  it("explains the date range when a date is outside it", () => {
    expect(validateExpense({ ...valid, date: "1999-01-01" }, TODAY)).toEqual({
      ok: false,
      field: "date",
      error: "Choose a date within the last 10 years or the next 12 months.",
    });
  });
});

describe("validateExpense: repeat", () => {
  it("keeps one of the five frequencies, leaves it out when absent, and refuses anything else", () => {
    const ok = validateExpense({ ...valid, repeat: "fortnightly" }, TODAY);
    expect(ok.ok && ok.input.repeat).toBe("fortnightly");
    const none = validateExpense({ ...valid, repeat: null }, TODAY);
    expect(none.ok && "repeat" in none.input).toBe(false);
    expect(validateExpense({ ...valid, repeat: "daily" }, TODAY)).toEqual({ ok: false, error: "Choose how often it repeats.", field: "repeat" });
  });
});

describe("validateExpense: paid with cash", () => {
  const cash = { ...valid, amountPence: undefined, paidWith: "cash", cash: { currency: "THB", amount: 20000 } };

  it("takes the local amount and currency; the pounds are worked out by the server", () => {
    const checked = validateExpense(cash, TODAY);
    expect(checked).toMatchObject({ ok: true, input: { paidWith: "cash", cash: { currency: "THB", amount: 20000 } } });
  });

  it("card is the default, and a card expense carries no cash", () => {
    expect(validateExpense({ ...valid, cash: { currency: "THB", amount: 1 } }, TODAY)).toMatchObject({ ok: true });
    const checked = validateExpense({ ...valid, paidWith: "card", cash: { currency: "THB", amount: 1 } }, TODAY);
    expect(checked.ok && checked.input.cash).toBeUndefined();
    expect(checked.ok && checked.input.paidWith).toBe("card");
  });

  it.each([
    [{ ...cash, cash: { currency: "THB", amount: 0 } }, "amount"],
    [{ ...cash, cash: { currency: "thb", amount: 100 } }, "amount"],
    [{ ...cash, cash: null }, "amount"],
    [{ ...cash, fundId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa" }, "fund"],
    [{ ...cash, repeat: "monthly" }, "repeat"],
    [{ ...valid, paidWith: "cheque" }, "paidWith"],
  ])("refuses %j on %s", (raw, field) => {
    expect(validateExpense(raw, TODAY)).toMatchObject({ ok: false, field });
  });
});

describe("validateExpense: trip and amount scope", () => {
  it.each(["auto", "none", HOLIDAY])("keeps the trip choice %s", (trip) => {
    expect(validateExpense({ ...valid, trip }, TODAY)).toMatchObject({ ok: true, input: { trip } });
  });

  it.each([undefined, null])("leaves the trip out when it is %s", (trip) => {
    const checked = validateExpense({ ...valid, trip }, TODAY);
    expect(checked.ok && "trip" in checked.input).toBe(false);
  });

  it.each(["", "x", 7])("refuses the trip %j", (trip) => {
    expect(validateExpense({ ...valid, trip }, TODAY)).toEqual({ ok: false, error: enGB.expenseChecks.trip, field: "trip" });
  });

  it.each(["this", "this_and_future"])("keeps the amount scope %s", (amountScope) => {
    expect(validateExpense({ ...valid, amountScope }, TODAY)).toMatchObject({ ok: true, input: { amountScope } });
  });

  it("drops an amount scope it doesn't know, without refusing the expense", () => {
    const checked = validateExpense({ ...valid, amountScope: "all" }, TODAY);
    expect(checked.ok && "amountScope" in checked.input).toBe(false);
    expect(checked.ok).toBe(true);
  });
});

describe("validateExpense: the first problem is the one reported", () => {
  // Every field wrong at once; each step fixes the field just reported, so the next one down the form is named.
  const steps: [string | undefined, string, Record<string, unknown>][] = [
    ["paidWith", enGB.cash.checks.paidWith, { paidWith: "card" }],
    ["amount", amountRequiredError(DEFAULT_I18N), { amountPence: 100 }],
    ["name", enGB.expenseChecks.name, { name: "Tesco" }],
    ["category", enGB.expenseChecks.category, { category: { name: "Gifts" } }],
    ["newCategory", enGB.expenseChecks.markKind("Gifts"), { category: { id: GROCERIES } }],
    ["date", enGB.expenseChecks.date, { date: "1999-01-01" }],
    ["date", enGB.expenseChecks.dateRange, { date: TODAY }],
    ["fund", enGB.expenseChecks.fund, { fundId: HOLIDAY }],
    ["accountLabel", enGB.expenseChecks.accountLength(50), { accountLabel: "Monzo" }],
    ["notes", enGB.expenseChecks.notesLength(500), { notes: "Weekly shop" }],
    ["repeat", enGB.expenseChecks.repeat, { repeat: "weekly" }],
    ["trip", enGB.expenseChecks.trip, { trip: "auto" }],
    ["debt", enGB.errors.debtNotFound, { debtId: null }],
  ];

  it("goes down the form in order, with each field's own message", () => {
    let raw: Record<string, unknown> = {
      paidWith: "cheque", amountPence: 0, name: "", category: "x", date: "x", fundId: "x", accountLabel: 1, notes: 1, repeat: "x", trip: "x", debtId: "x",
    };
    for (const [field, error, fix] of steps) {
      expect(validateExpense(raw, TODAY)).toEqual({ ok: false, error, field });
      raw = { ...raw, ...fix };
    }
    expect(validateExpense(raw, TODAY)).toEqual({
      ok: true,
      input: {
        name: "Tesco", amountPence: 100, date: TODAY, category: { id: GROCERIES }, fundId: HOLIDAY, accountLabel: "Monzo",
        notes: "Weekly shop", repeat: "weekly", trip: "auto", debtId: null, paidWith: "card",
      },
    });
  });

  it("says what is wrong with cash, a new category's name and a missing expense", () => {
    const cash = { ...valid, paidWith: "cash", cash: { currency: "THB", amount: 20000 } };
    expect(validateExpense({ ...cash, cash: { currency: "THB", amount: 10_000_000_001 } }, TODAY)).toMatchObject({ error: enGB.cash.checks.cashAmount });
    expect(validateExpense({ ...cash, fundId: HOLIDAY }, TODAY)).toMatchObject({ error: enGB.cash.checks.cashFund });
    expect(validateExpense({ ...cash, repeat: "weekly" }, TODAY)).toMatchObject({ error: enGB.cash.checks.cashRepeat });
    expect(validateExpense({ ...valid, category: { name: " ", kind: "need" } }, TODAY)).toMatchObject({ error: enGB.expenseChecks.newCategoryName });
    expect(validateExpense({ ...valid, name: "x".repeat(101) }, TODAY)).toMatchObject({ error: enGB.expenseChecks.nameLength(100) });
    expect(validateExpense("x", TODAY)).toEqual({ ok: false, error: enGB.expenseChecks.missing });
  });
});

describe("newExpenseValues ?name=", () => {
  it("prefills the name from a suggestion, trimmed to 80 characters", async () => {
    const { newExpenseValues } = await import("./expense");
    expect(newExpenseValues({ name: "Council tax" }, [], "2026-12-13").name).toBe("Council tax");
    expect(newExpenseValues({ name: "x".repeat(100) }, [], "2026-12-13").name).toHaveLength(80);
    expect(newExpenseValues({}, [], "2026-12-13").name).toBe("");
  });
});

describe("newExpenseValues ?debt= (Log a payment)", () => {
  it("presets one of the user's debts, and ignores anything else", async () => {
    const { newExpenseValues } = await import("./expense");
    const debts = [{ id: "card" }];
    expect(newExpenseValues({ debt: "card" }, [], "2026-12-13", debts).debtId).toBe("card");
    expect(newExpenseValues({ debt: "someone-else" }, [], "2026-12-13", debts)).not.toHaveProperty("debtId");
    expect(newExpenseValues({}, [], "2026-12-13")).not.toHaveProperty("debtId");
  });
});

describe("validateExpense debtId", () => {
  it("passes a debt id or null through, and refuses anything else", async () => {
    const { validateExpense } = await import("./expense");
    const base = { name: "Card", amountPence: 100, date: "2026-12-13", category: { id: "11111111-1111-4111-8111-111111111111" }, fundId: null };
    const id = "33333333-3333-4333-8333-333333333333";
    expect(validateExpense({ ...base, debtId: id }, "2026-12-13")).toMatchObject({ ok: true, input: { debtId: id } });
    expect(validateExpense({ ...base, debtId: null }, "2026-12-13")).toMatchObject({ ok: true, input: { debtId: null } });
    expect(validateExpense(base, "2026-12-13")).toMatchObject({ ok: true, input: expect.not.objectContaining({ debtId: expect.anything() }) });
    expect(validateExpense({ ...base, debtId: "x" }, "2026-12-13")).toMatchObject({ ok: false, field: "debt" });
  });
});

describe("newExpenseValues ?trip=", () => {
  const TRIP = "11111111-1111-4111-8111-111111111111";
  it("puts the new expense in that trip, e.g. flights paid before it (board J20)", async () => {
    const { newExpenseValues } = await import("./expense");
    expect(newExpenseValues({ trip: TRIP }, [], "2026-12-13", [], [{ id: TRIP }]).trip).toBe(TRIP);
  });
  it("ignores a trip the user doesn't have", async () => {
    const { newExpenseValues } = await import("./expense");
    expect(newExpenseValues({ trip: TRIP }, [], "2026-12-13", [], []).trip).toBeUndefined();
  });
});
