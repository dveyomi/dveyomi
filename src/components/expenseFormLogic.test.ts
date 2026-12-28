import { describe, expect, it } from "vitest";
import { enGB } from "@/i18n/messages/en-GB";
import type { ExpenseFormValues } from "@/lib/validation/expense";
import { cashCurrenciesFor, debtHint, expensePayload, fundChoice, paymentState, pickPills, switchPaidWith, tripState } from "./expenseFormLogic";

const base: ExpenseFormValues = { name: "Tesco", amountText: "12.50", date: "2026-11-21", categoryId: "c1", fundId: null, accountLabel: "Monzo", notes: "" };
const TAIWAN = { id: "t1", name: "Taiwan", startDate: "2026-11-18", endDate: "2026-11-28" };
const source = (date: string, leftLocal = 100) => ({ id: date, date, createdAt: `${date}T08:00:00Z`, localAmount: 100, homeAmount: 100, leftLocal, leftHome: leftLocal });

describe("pickPills", () => {
  const cats = ["Bills", "Eating out", "Fun", "Gifts", "Travel", "Zoo"].map((name) => ({ id: name, name, kind: "want" as const }));
  const names = (o: Partial<Parameters<typeof pickPills>[1]>) => pickPills(cats, { usage: {}, chosenId: null, suggestedId: null, ownId: null, ...o }).pills.map((c) => c.name);

  it("shows the four most used, then by name", () => {
    expect(names({})).toEqual(["Bills", "Eating out", "Fun", "Gifts"]);
    expect(names({ usage: { Zoo: 5, Travel: 2 } })).toEqual(["Zoo", "Travel", "Bills", "Eating out"]);
  });
  it("always includes the chosen and suggested ones, in the same order", () => {
    expect(names({ chosenId: "Zoo", suggestedId: "Travel" })).toEqual(["Bills", "Eating out", "Travel", "Zoo"]);
  });
  it("editing, the expense's own category leads", () => {
    expect(names({ ownId: "Zoo", chosenId: "Bills" })).toEqual(["Zoo", "Bills", "Eating out", "Fun"]);
  });
});

describe("tripState", () => {
  it("follows the date while automatic, and the picked trip otherwise", () => {
    expect(tripState(undefined, "2026-11-20", [TAIWAN])).toEqual({ autoTrip: true, inTrip: TAIWAN, showTrip: true });
    expect(tripState("auto", "2026-12-20", [TAIWAN])).toEqual({ autoTrip: true, inTrip: undefined, showTrip: false });
    expect(tripState("t1", "2026-10-01", [TAIWAN])).toEqual({ autoTrip: false, inTrip: TAIWAN, showTrip: true });
    expect(tripState("none", "2026-11-20", [TAIWAN])).toEqual({ autoTrip: false, inTrip: undefined, showTrip: true });
  });
  it("has no trip for a date that isn't one", () => {
    expect(tripState("auto", "", [TAIWAN])).toEqual({ autoTrip: true, inTrip: undefined, showTrip: false });
  });
});

describe("paying with cash", () => {
  it("lists currencies by their newest withdrawal, leaving out empty ones unless chosen", () => {
    const sources = { JPY: [source("2026-11-10")], THB: [source("2026-11-01"), source("2026-11-20")], TWD: [source("2026-11-21", 0)] };
    expect(cashCurrenciesFor(sources, null)).toEqual(["THB", "JPY"]);
    expect(cashCurrenciesFor(sources, "TWD")).toEqual(["TWD", "THB", "JPY"]);
  });
  it("a recurring payment is always card", () => {
    const state = paymentState({ recurring: true, values: { ...base, paidWith: "cash" }, initialPaidWith: "cash", inTrip: true, cashSources: { THB: [source("2026-11-20")] } });
    expect(state).toMatchObject({ paidCash: false, showPaidWith: false });
  });
});

describe("fundChoice", () => {
  const choose = (balancePence: number, o: Partial<Parameters<typeof fundChoice>[0]> = {}) =>
    fundChoice({ funds: [{ id: "f1", name: "Taiwan", balancePence }], tripFundId: "f1", touched: false, chosenId: null, amountPence: 1250, initialFundId: null, initialAmountPence: 0, ...o });

  it("uses the trip's pot only when it can pay", () => {
    expect(choose(5000).fundId).toBe("f1");
    expect(choose(1000).fundId).toBeNull();
    expect(choose(0, { amountPence: 0 }).fundId).toBeNull();
  });
  it("keeps your own choice once Paid from is touched", () => {
    expect(choose(5000, { touched: true }).fundId).toBeNull();
  });
  it("says which pot is short, counting what this expense already took from it", () => {
    expect(choose(1000, { touched: true, chosenId: "f1" }).short).toEqual({ name: "Taiwan", balancePence: 1000 });
    expect(choose(1000, { touched: true, chosenId: "f1", initialFundId: "f1", initialAmountPence: 1000 }).short).toBeNull();
  });
});

describe("debtHint", () => {
  const debt = { id: "d1", name: "Zable", leftPence: 5000 };
  const money = (p: number) => `£${p / 100}`;
  it("covers none, part and all of the debt", () => {
    expect(debtHint(enGB, money, "Debts", null, 1000)).toBe(enGB.debts.hintNone("Debts"));
    expect(debtHint(enGB, money, "Debts", debt, 1000)).toBe(enGB.debts.hintDown("Debts", "Zable", "£40"));
    expect(debtHint(enGB, money, "Debts", debt, 5000)).toBe(enGB.debts.hintPaysOff("Debts", "Zable"));
  });
});

describe("expensePayload", () => {
  const send = (o: Partial<Parameters<typeof expensePayload>[0]> = {}) =>
    expensePayload({
      values: base, initial: base, editing: false, paidCash: false, cashCode: null, cashLocal: null, amountPence: 1250, newCategory: null,
      fundId: "f1", repeat: null, initialRepeat: null, countsAs: null, hasTrips: false, askDebt: false, ...o,
    });

  it("sends a plain card expense with nothing extra", () => {
    expect(send()).toEqual({ name: "Tesco", amountPence: 1250, date: "2026-11-21", category: { id: "c1" }, fundId: "f1", accountLabel: "Monzo", notes: "" });
  });
  it("cash sends its local amount, no fund and no repeat; no cash to pay with sends none", () => {
    const cash = send({ paidCash: true, cashCode: "THB", cashLocal: 20000, repeat: "monthly" });
    expect(cash).toMatchObject({ paidWith: "cash", cash: { currency: "THB", amount: 20000 }, fundId: null });
    expect(cash).not.toHaveProperty("repeat");
    expect(cash).not.toHaveProperty("amountPence");
    expect(send({ paidCash: true })).toMatchObject({ cash: null });
  });
  it("an edit from cash to card says so", () => {
    expect(send({ editing: true, initial: { ...base, paidWith: "cash" } })).toMatchObject({ paidWith: "card", amountPence: 1250 });
  });
  it("editing sends Repeat only when it changed, including to Never", () => {
    expect(send({ editing: true, repeat: "monthly", initialRepeat: "monthly" })).not.toHaveProperty("repeat");
    expect(send({ editing: true, repeat: null, initialRepeat: "monthly" })).toHaveProperty("repeat", null);
    expect(send({ repeat: "monthly" })).toHaveProperty("repeat", "monthly");
  });
  it("sends the picked debt or none, and unlinks it when the debt row goes", () => {
    expect(send({ askDebt: true, values: { ...base, debtId: "d1" } })).toHaveProperty("debtId", "d1");
    expect(send({ askDebt: true })).toHaveProperty("debtId", null);
    expect(send({ initial: { ...base, debtId: "d1" } })).toHaveProperty("debtId", null);
    expect(send()).not.toHaveProperty("debtId");
  });
  it("sends Trip only when there are trips", () => {
    expect(send({ hasTrips: true })).toHaveProperty("trip", "auto");
    expect(send({ hasTrips: true, values: { ...base, trip: "none" } })).toHaveProperty("trip", "none");
  });
});

describe("switchPaidWith", () => {
  const empty = { ...base, amountText: "", cashText: "" };
  const savedCash = { ...base, paidWith: "cash" as const, amountText: "5.90", cashText: "250", cashCurrency: "TWD" };

  it("keeps the number you typed, whichever way you switch", () => {
    expect(switchPaidWith({ ...empty, amountText: "250" }, empty, false, "cash")).toEqual({ paidWith: "cash", cashText: "250" });
    expect(switchPaidWith({ ...empty, paidWith: "cash", cashText: "300" }, empty, false, "card")).toEqual({ paidWith: "card", amountText: "300" });
  });
  it("from one cash currency to another changes only the currency", () => {
    expect(switchPaidWith({ ...empty, paidWith: "cash", cashText: "300", cashCurrency: "TWD" }, empty, false, "cash", "JPY")).toEqual({ paidWith: "cash", cashCurrency: "JPY" });
  });
  it("a saved cash expense goes back to its saved pounds, never NT$250 to £250, and back again", () => {
    const toCard = switchPaidWith(savedCash, savedCash, true, "card");
    expect(toCard).toEqual({ paidWith: "card" });
    expect(switchPaidWith({ ...savedCash, ...toCard }, savedCash, true, "cash")).toEqual({ paidWith: "cash" });
  });
  it("editing, a number typed since is kept like any other", () => {
    expect(switchPaidWith({ ...savedCash, cashText: "300" }, savedCash, true, "card")).toEqual({ paidWith: "card", amountText: "300" });
  });
  it("a saved card amount isn't taken for local cash", () => {
    expect(switchPaidWith(base, base, true, "cash")).toEqual({ paidWith: "cash" });
  });
});
