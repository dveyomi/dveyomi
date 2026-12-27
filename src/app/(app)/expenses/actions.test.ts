import { beforeEach, describe, expect, it, vi } from "vitest";

const { saveExpense, setExpenseRepeat, countAsPayment, deleteTransaction, deleteExpense, undoDeleteExpense, redirect, getUserId } = vi.hoisted(() => ({
  saveExpense: vi.fn(),
  countAsPayment: vi.fn(),
  deleteExpense: vi.fn(),
  undoDeleteExpense: vi.fn(),
  setExpenseRepeat: vi.fn(),
  deleteTransaction: vi.fn(),
  getUserId: vi.fn(),
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({}), getUserId }));
vi.mock("next/navigation", () => ({ redirect }));
vi.mock("@/lib/today", () => ({ getToday: async () => "2026-11-21" }));
const { revalidatePath } = vi.hoisted(() => ({ revalidatePath: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath }));
const { loadBudgetView } = vi.hoisted(() => ({ loadBudgetView: vi.fn() }));
vi.mock("@/lib/data/budget", () => ({ loadBudgetView }));
vi.mock("@/lib/data/transactions", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/data/transactions")>()),
  saveExpense,
  setExpenseRepeat,
  countAsPayment,
  deleteTransaction,
  deleteExpense,
  undoDeleteExpense,
  loadExpenseOptions: async () => ({ categories: [{ id: "11111111-1111-4111-8111-111111111111", name: "Eating out", kind: "want" }], funds: [] }),
}));
const debts = vi.hoisted(() => ({ linkExpenseToDebt: vi.fn(), linkRuleToDebt: vi.fn(), ruleOf: vi.fn() }));
vi.mock("@/lib/data/debts", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/data/debts")>()),
  linkExpenseToDebt: debts.linkExpenseToDebt,
  linkRuleToDebt: debts.linkRuleToDebt,
}));
const upcoming = vi.hoisted(() => ({ loadUpcoming: vi.fn() }));
vi.mock("@/lib/data/recurring", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/data/recurring")>()),
  ruleOfTransaction: debts.ruleOf,
  loadUpcoming: upcoming.loadUpcoming,
}));
const trips = vi.hoisted(() => ({ tripCovering: vi.fn() }));
vi.mock("@/lib/data/trips", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/data/trips")>()),
  tripCovering: trips.tripCovering,
}));
const funds = vi.hoisted(() => ({ fundCanPay: vi.fn() }));
vi.mock("@/lib/data/funds", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/data/funds")>()),
  fundCanPay: funds.fundCanPay,
}));
beforeEach(() => {
  funds.fundCanPay.mockReset().mockResolvedValue({ ok: true });
});
const claude = vi.hoisted(() => ({ voiceEnabled: vi.fn(), readEntriesWithClaude: vi.fn() }));
vi.mock("@/lib/voice/claude", () => claude);
vi.mock("@/lib/data/cash", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/data/cash")>()),
  loadCashSources: async () => ({ TWD: [{ leftLocal: 500000 }] }),
}));

import { NameTakenError } from "@/lib/data/budgetEdit";
import { DuplicateOccurrenceError, ExpenseUndoRefusedError, MissingReferenceError, NotRepeatableError, PaymentNotMatchedError, TransactionNotFoundError } from "@/lib/data/transactions";
import { undoDeleteExpenseAction } from "./actions";
import { addAnotherExpenseAction, deleteExpenseAction, readVoiceAction, removeExpenseAction, saveExpenseAction, saveVoiceEntriesAction } from "./actions";

const GROCERIES = "11111111-1111-4111-8111-111111111111";
const TXN = "22222222-2222-4222-8222-222222222222";
const valid = { name: " Tesco ", amountPence: 1250, date: "2026-11-21", category: { id: GROCERIES }, fundId: null, accountLabel: "", notes: "" };
const checked = { name: "Tesco", amountPence: 1250, date: "2026-11-21", category: { id: GROCERIES }, fundId: null };

describe("saveExpenseAction", () => {
  beforeEach(() => {
    saveExpense.mockReset().mockResolvedValue(TXN);
    setExpenseRepeat.mockReset().mockResolvedValue(undefined);
    countAsPayment.mockReset().mockResolvedValue(undefined);
    deleteTransaction.mockReset().mockResolvedValue(undefined);
    getUserId.mockReset().mockResolvedValue("user-1");
    debts.linkExpenseToDebt.mockReset().mockResolvedValue(undefined);
    debts.linkRuleToDebt.mockReset().mockResolvedValue(undefined);
    debts.ruleOf.mockReset().mockResolvedValue(null);
    upcoming.loadUpcoming.mockReset().mockResolvedValue({ due: [{ ruleId: RULE, name: "Tesco", date: "2026-11-22", pence: 1250 }], next: [] });
  });

  const RULE = "44444444-4444-4444-8444-444444444444";

  it("trusts no due date the server doesn't have still to add: nothing is saved (C2n)", async () => {
    upcoming.loadUpcoming.mockResolvedValue({ due: [{ ruleId: RULE, name: "Tesco", date: "2026-11-23", pence: 1250 }], next: [] });
    expect(await saveExpenseAction({}, { ...valid, countsAs: { ruleId: RULE, date: "2026-11-22" } })).toEqual({ error: expect.stringMatching(/isn't that payment/) });
    expect(saveExpense).not.toHaveBeenCalled();
    expect(countAsPayment).not.toHaveBeenCalled();
    expect(upcoming.loadUpcoming).toHaveBeenCalledWith({}, "2026-11-21");
  });

  it("if taking the expense back out fails too, says it was saved on its own, so nobody misses a double", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    countAsPayment.mockRejectedValue(new PaymentNotMatchedError());
    deleteTransaction.mockRejectedValue(new Error("network"));
    expect(await saveExpenseAction({}, { ...valid, countsAs: { ruleId: RULE, date: "2026-11-22" } })).toEqual({
      error: expect.stringMatching(/^Saved on its own/),
    });
    expect(log).toHaveBeenCalled();
  });

  it("editing, a new debt is linked before Repeat is set, and the recurring payment pays that debt too", async () => {
    const DEBT = "33333333-3333-4333-8333-333333333333";
    debts.ruleOf.mockResolvedValue("rule-1");
    await expect(saveExpenseAction({ id: TXN }, { ...valid, debtId: DEBT, repeat: "monthly" })).rejects.toThrow("NEXT_REDIRECT");
    expect(debts.linkExpenseToDebt).toHaveBeenCalledWith({}, TXN, DEBT);
    expect(debts.linkExpenseToDebt.mock.invocationCallOrder[0]).toBeLessThan(setExpenseRepeat.mock.invocationCallOrder[0]);
    expect(debts.linkRuleToDebt).toHaveBeenCalledWith({}, "rule-1", DEBT);
  });
  it("a new expense that matches a recurring payment is saved as that payment (C2n, R133)", async () => {
    await expect(saveExpenseAction({}, { ...valid, countsAs: { ruleId: RULE, date: "2026-11-22" } })).rejects.toThrow("NEXT_REDIRECT");
    expect(saveExpense).toHaveBeenCalledWith({}, null, checked);
    expect(countAsPayment).toHaveBeenCalledWith({}, TXN, RULE, "2026-11-22");
  });

  it("without the match (It's a different payment), nothing links it", async () => {
    await expect(saveExpenseAction({}, valid)).rejects.toThrow("NEXT_REDIRECT");
    expect(countAsPayment).not.toHaveBeenCalled();
  });

  it("ignores a malformed match, and never links when editing", async () => {
    await expect(saveExpenseAction({}, { ...valid, countsAs: { ruleId: "x", date: "2026-11-22" } })).rejects.toThrow("NEXT_REDIRECT");
    await expect(saveExpenseAction({ id: TXN }, { ...valid, countsAs: { ruleId: RULE, date: "2026-11-22" } })).rejects.toThrow("NEXT_REDIRECT");
    expect(countAsPayment).not.toHaveBeenCalled();
  });

  it("a match that no longer holds takes the new expense back out and says so, so nothing counts twice", async () => {
    countAsPayment.mockRejectedValue(new PaymentNotMatchedError());
    expect(await saveExpenseAction({}, { ...valid, countsAs: { ruleId: RULE, date: "2026-11-22" } })).toEqual({ error: expect.stringMatching(/isn't that payment/) });
    expect(deleteTransaction).toHaveBeenCalledWith({}, TXN);
  });

  it("saves the checked expense, then returns to returnTo", async () => {
    await expect(saveExpenseAction({ returnTo: "/budget/abc" }, valid)).rejects.toThrow("NEXT_REDIRECT:/budget/abc");
    expect(saveExpense).toHaveBeenCalledWith({}, null, checked);
  });

  it("names a new expense in the link back, for its row's tint, but not an edited one (R148)", async () => {
    await expect(saveExpenseAction({ returnTo: "/budget/abc" }, valid)).rejects.toThrow(`NEXT_REDIRECT:/budget/abc#added-${TXN}`);
    await expect(saveExpenseAction({ id: TXN, returnTo: "/budget/abc" }, valid)).rejects.toThrow(/^NEXT_REDIRECT:\/budget\/abc$/);
  });

  it.each([undefined, "", "https://evil.test", "//evil.test", "/\\evil.test", "budget"])(
    "returns to /expenses when returnTo is %s",
    async (returnTo) => {
      await expect(saveExpenseAction({ returnTo }, valid)).rejects.toThrow("NEXT_REDIRECT:/expenses");
    },
  );

  it("updates the expense being edited", async () => {
    await expect(saveExpenseAction({ id: TXN }, valid)).rejects.toThrow("NEXT_REDIRECT:/expenses");
    expect(saveExpense).toHaveBeenCalledWith({}, TXN, checked);
  });

  it("links the expense to the debt picked in Which debt?, and its recurring payment too", async () => {
    const DEBT = "33333333-3333-4333-8333-333333333333";
    debts.ruleOf.mockResolvedValue("rule-1");
    await expect(saveExpenseAction({}, { ...valid, debtId: DEBT, repeat: "monthly" })).rejects.toThrow("NEXT_REDIRECT:/expenses");
    expect(saveExpense).toHaveBeenCalledWith({}, null, { ...checked, repeat: "monthly" });
    expect(debts.linkExpenseToDebt).toHaveBeenCalledWith({}, TXN, DEBT);
    expect(debts.linkRuleToDebt).toHaveBeenCalledWith({}, "rule-1", DEBT);
  });

  it("unlinks when None is picked, and leaves the link alone when the form has no debt row", async () => {
    debts.linkExpenseToDebt.mockClear();
    await expect(saveExpenseAction({ id: TXN }, { ...valid, debtId: null })).rejects.toThrow("NEXT_REDIRECT");
    expect(debts.linkExpenseToDebt).toHaveBeenCalledWith({}, TXN, null);
    debts.linkExpenseToDebt.mockClear();
    await expect(saveExpenseAction({ id: TXN }, valid)).rejects.toThrow("NEXT_REDIRECT");
    expect(debts.linkExpenseToDebt).not.toHaveBeenCalled();
    expect(await saveExpenseAction({}, { ...valid, debtId: "x" })).toEqual({ error: expect.any(String), field: "debt" });
  });

  it("refuses a malformed expense id", async () => {
    expect(await saveExpenseAction({ id: "x" }, valid)).toEqual({ error: expect.any(String) });
    expect(saveExpense).not.toHaveBeenCalled();
  });

  it("returns the first problem with its field and saves nothing", async () => {
    expect(await saveExpenseAction({}, { ...valid, amountPence: 0 })).toEqual({ error: expect.any(String), field: "amount" });
    expect(saveExpense).not.toHaveBeenCalled();
  });

  it("refuses a date outside 10 years back to a year ahead of the server's today", async () => {
    expect(await saveExpenseAction({}, { ...valid, date: "2027-11-22" })).toEqual({ error: expect.any(String), field: "date" });
    expect(await saveExpenseAction({}, { ...valid, date: "2016-11-20" })).toEqual({ error: expect.any(String), field: "date" });
    expect(saveExpense).not.toHaveBeenCalled();
  });

  it.each([
    ["a tab", "/\t/evil.test"],
    ["a newline", "/\n/evil.test"],
    ["a non-string", 42],
  ])("returns to /expenses when returnTo hides another site behind %s", async (_, returnTo) => {
    await expect(saveExpenseAction({ returnTo } as never, valid)).rejects.toThrow("NEXT_REDIRECT:/expenses");
  });

  it("sends signed-out callers to /login without saving", async () => {
    getUserId.mockResolvedValue(null);
    await expect(saveExpenseAction({}, valid)).rejects.toThrow("NEXT_REDIRECT:/login");
    expect(saveExpense).not.toHaveBeenCalled();
  });

  it("returns a taken category name on the new-category field", async () => {
    saveExpense.mockRejectedValue(new NameTakenError("Gifts"));
    expect(await saveExpenseAction({}, { ...valid, category: { name: "gifts", kind: "want" } })).toEqual({
      error: "You already have a category called Gifts.",
      field: "newCategory",
    });
  });

  it("asks for a reload when a category, fund or the expense has gone", async () => {
    saveExpense.mockRejectedValue(new MissingReferenceError());
    expect(await saveExpenseAction({}, valid)).toEqual({ error: new MissingReferenceError().message });
    saveExpense.mockRejectedValue(new TransactionNotFoundError());
    expect(await saveExpenseAction({ id: TXN }, valid)).toEqual({ error: new TransactionNotFoundError().message });
  });

  it("saves Repeat with a new expense", async () => {
    await expect(saveExpenseAction({}, { ...valid, repeat: "monthly" })).rejects.toThrow("NEXT_REDIRECT:/expenses");
    expect(saveExpense).toHaveBeenCalledWith({}, null, { ...checked, repeat: "monthly" });
  });

  it('"This and future payments" is one save: the scope goes to saveExpense with the expense', async () => {
    await expect(saveExpenseAction({ id: TXN }, { ...valid, amountScope: "this_and_future" })).rejects.toThrow("NEXT_REDIRECT");
    expect(saveExpense).toHaveBeenCalledTimes(1);
    expect(saveExpense).toHaveBeenCalledWith({}, TXN, { ...checked, amountScope: "this_and_future" });
  });

  it("editing, a changed Repeat is set on the saved expense after it is saved (B10, B10q)", async () => {
    await expect(saveExpenseAction({ id: TXN }, { ...valid, repeat: "monthly" })).rejects.toThrow("NEXT_REDIRECT");
    expect(saveExpense).toHaveBeenCalledWith({}, TXN, checked);
    expect(setExpenseRepeat).toHaveBeenCalledWith({}, TXN, "monthly", "2026-11-21");
    expect(saveExpense.mock.invocationCallOrder[0]).toBeLessThan(setExpenseRepeat.mock.invocationCallOrder[0]);
  });

  it("editing, Repeat null is Never: it stops the recurring payment", async () => {
    await expect(saveExpenseAction({ id: TXN }, { ...valid, repeat: null })).rejects.toThrow("NEXT_REDIRECT");
    expect(setExpenseRepeat).toHaveBeenCalledWith({}, TXN, null, "2026-11-21");
  });

  it("editing without Repeat in the form leaves it alone; adding never calls it", async () => {
    await expect(saveExpenseAction({ id: TXN }, valid)).rejects.toThrow("NEXT_REDIRECT");
    await expect(saveExpenseAction({}, { ...valid, repeat: "monthly" })).rejects.toThrow("NEXT_REDIRECT");
    expect(setExpenseRepeat).not.toHaveBeenCalled();
  });

  it("refuses a Repeat that isn't a frequency, and saves nothing", async () => {
    expect(await saveExpenseAction({ id: TXN }, { ...valid, repeat: "daily" })).toEqual({ error: expect.any(String), field: "repeat" });
    expect(saveExpense).not.toHaveBeenCalled();
  });

  it("a cash expense that can't repeat says so on Repeat", async () => {
    setExpenseRepeat.mockRejectedValue(new NotRepeatableError());
    expect(await saveExpenseAction({ id: TXN }, { ...valid, repeat: "monthly" })).toEqual({ error: expect.any(String), field: "repeat" });
  });

  it("puts a clash with another payment of the same recurring payment on the date", async () => {
    saveExpense.mockRejectedValue(new DuplicateOccurrenceError());
    expect(await saveExpenseAction({ id: TXN }, valid)).toEqual({ error: new DuplicateOccurrenceError().message, field: "date" });
  });

  it("explains an unexpected failure without losing the form", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    saveExpense.mockRejectedValue(new Error("network"));
    expect(await saveExpenseAction({}, valid)).toEqual({ error: expect.stringMatching(/couldn't save/i) });
  });
});

describe("saveExpenseAction: Paid from a pot", () => {
  const POT = "55555555-5555-4555-8555-555555555555";
  beforeEach(() => {
    saveExpense.mockReset().mockResolvedValue("t1");
    getUserId.mockResolvedValue("user-1");
  });

  it("refuses a pot that holds less than the expense, and says how much it holds", async () => {
    funds.fundCanPay.mockResolvedValue({ ok: false, name: "Taiwan", balancePence: 0 });
    expect(await saveExpenseAction({}, { ...valid, amountPence: 13100, fundId: POT })).toEqual({
      error: "Taiwan holds £0.00. Choose Spending money, or add money to Taiwan first.",
      field: "fund",
    });
    expect(funds.fundCanPay).toHaveBeenCalledWith({}, POT, 13100, null);
    expect(saveExpense).not.toHaveBeenCalled();
  });

  it("checks an edit against the pot with the expense's own amount added back", async () => {
    await expect(saveExpenseAction({ id: TXN }, { ...valid, amountPence: 13100, fundId: POT })).rejects.toThrow("NEXT_REDIRECT");
    expect(funds.fundCanPay).toHaveBeenCalledWith({}, POT, 13100, TXN);
    expect(saveExpense).toHaveBeenCalled();
  });

  it("doesn't check a pot for spending money", async () => {
    await expect(saveExpenseAction({}, valid)).rejects.toThrow("NEXT_REDIRECT");
    expect(funds.fundCanPay).not.toHaveBeenCalled();
  });
});

describe("deleteExpenseAction (B1d: no confirm, a toast with Undo)", () => {
  const SNAPSHOT = { transaction: { id: TXN } };
  beforeEach(() => {
    deleteExpense.mockReset().mockResolvedValue(SNAPSHOT);
    undoDeleteExpense.mockReset().mockResolvedValue(TXN);
    getUserId.mockReset().mockResolvedValue("user-1");
    revalidatePath.mockReset();
  });

  it("deletes the expense and hands back what Undo needs, without redirecting (the form goes back itself)", async () => {
    expect(await deleteExpenseAction({ id: TXN, returnTo: "/budget" })).toEqual({ deleted: SNAPSHOT });
    expect(deleteExpense).toHaveBeenCalledWith({}, TXN);
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it("refuses a malformed id", async () => {
    expect(await deleteExpenseAction({ id: "x" })).toEqual({ error: expect.any(String) });
    expect(deleteExpense).not.toHaveBeenCalled();
  });

  it("an expense already gone asks for a reload", async () => {
    deleteExpense.mockRejectedValue(new TransactionNotFoundError());
    expect(await deleteExpenseAction({ id: TXN })).toEqual({ error: new TransactionNotFoundError().message });
  });

  it("Undo puts it back and refreshes the pages", async () => {
    expect(await undoDeleteExpenseAction(SNAPSHOT)).toEqual({ id: TXN });
    expect(undoDeleteExpense).toHaveBeenCalledWith({}, SNAPSHOT);
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it("an Undo that can't put it back says why, for the screen (R131)", async () => {
    undoDeleteExpense.mockRejectedValue(new ExpenseUndoRefusedError());
    expect(await undoDeleteExpenseAction(SNAPSHOT)).toEqual({ error: expect.stringMatching(/can't be put back/) });
  });

  it("sends signed-out callers to /login", async () => {
    getUserId.mockResolvedValue(null);
    await expect(undoDeleteExpenseAction(SNAPSHOT)).rejects.toThrow("NEXT_REDIRECT:/login");
    expect(undoDeleteExpense).not.toHaveBeenCalled();
  });
});

describe("removeExpenseAction (delete in place, from the day sheet)", () => {
  beforeEach(() => {
    deleteTransaction.mockReset().mockResolvedValue(undefined);
    getUserId.mockReset().mockResolvedValue("user-1");
    revalidatePath.mockReset();
  });

  it("deletes the expense and refreshes the pages, without redirecting", async () => {
    expect(await removeExpenseAction(TXN)).toEqual({});
    expect(deleteTransaction).toHaveBeenCalledWith({}, TXN);
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it.each(["x", undefined, 42])("refuses a malformed id (%s)", async (id) => {
    expect(await removeExpenseAction(id)).toEqual({ error: expect.any(String) });
    expect(deleteTransaction).not.toHaveBeenCalled();
  });

  it("an expense already gone asks for a reload, and says it is gone (voice Undo counts it as removed)", async () => {
    deleteTransaction.mockRejectedValue(new TransactionNotFoundError());
    expect(await removeExpenseAction(TXN)).toEqual({ error: new TransactionNotFoundError().message, gone: true });
  });

  it("explains an unexpected failure", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    deleteTransaction.mockRejectedValue(new Error("boom"));
    expect(await removeExpenseAction(TXN)).toEqual({
      error: "We couldn't delete this expense. Check your connection and try again.",
    });
    spy.mockRestore();
  });

  it("sends signed-out callers to /login", async () => {
    getUserId.mockResolvedValue(null);
    await expect(removeExpenseAction(TXN)).rejects.toThrow("NEXT_REDIRECT:/login");
    expect(deleteTransaction).not.toHaveBeenCalled();
  });
});

describe("addAnotherExpenseAction", () => {
  beforeEach(() => {
    saveExpense.mockReset().mockResolvedValue(TXN);
    getUserId.mockReset().mockResolvedValue("user-1");
    loadBudgetView.mockReset().mockResolvedValue({
      period: { start: "2026-11-24", end: "2026-12-23", nextStart: "2026-12-24" },
      summary: { safeToSpendPerDayPence: 4120 },
      categories: [],
    });
  });

  it("saves without leaving the form and says what you can now spend a day, and until when", async () => {
    expect(await addAnotherExpenseAction(valid)).toEqual({ saved: { id: TXN, safePerDayPence: 4120, until: "2026-12-23" } });
    expect(saveExpense).toHaveBeenCalledWith({}, null, checked);
    expect(redirect).not.toHaveBeenCalledWith(expect.stringMatching(/^\/expenses/));
  });

  it("with no budget yet, it still saves and leaves out the daily figure", async () => {
    loadBudgetView.mockResolvedValue({ period: { start: "2026-11-01", end: "2026-11-30", nextStart: "2026-12-01" }, summary: null, categories: [] });
    expect(await addAnotherExpenseAction(valid)).toEqual({ saved: { id: TXN, safePerDayPence: null, until: null } });
  });

  it("returns a check's error and saves nothing", async () => {
    expect(await addAnotherExpenseAction({ ...valid, amountPence: 0 })).toEqual({ error: expect.any(String), field: "amount" });
    expect(saveExpense).not.toHaveBeenCalled();
  });
});

describe("voice entries", () => {

  beforeEach(() => {
    claude.voiceEnabled.mockReset().mockReturnValue(true);
    claude.readEntriesWithClaude.mockReset();
    saveExpense.mockReset().mockResolvedValue(TXN);
    getUserId.mockReset().mockResolvedValue("user-1");
    redirect.mockClear();
    trips.tripCovering.mockReset().mockResolvedValue(null);
  });

  it("without an API key, says voice isn't set up and asks Claude nothing", async () => {
    claude.voiceEnabled.mockReturnValue(false);
    expect(await readVoiceAction("sweet potato 35")).toEqual({ error: expect.stringMatching(/isn't set up/) });
    expect(claude.readEntriesWithClaude).not.toHaveBeenCalled();
  });

  it("reads what was said into checked entries", async () => {
    claude.readEntriesWithClaude.mockResolvedValue({
      entries: [{ name: "Sweet potato", amount: "35", currency: "TWD", categoryId: GROCERIES, date: "2026-11-21" }],
    });
    expect(await readVoiceAction("sweet potato 35 Taiwanese dollars")).toEqual({
      entries: [{ name: "Sweet potato", paidWith: "cash", currency: "TWD", amount: 3500, categoryId: GROCERIES, date: "2026-11-21" }],
    });
    expect(claude.readEntriesWithClaude).toHaveBeenCalledWith("sweet potato 35 Taiwanese dollars", expect.objectContaining({ today: "2026-11-21", home: "GBP", cashCurrencies: ["TWD"] }));
  });

  it("nothing understood is an empty list, for C17; an empty text, a refusal or a failure each get a message", async () => {
    expect(await readVoiceAction("  ")).toEqual({ error: expect.any(String) });
    claude.readEntriesWithClaude.mockResolvedValue({ entries: [] });
    expect(await readVoiceAction("hello")).toEqual({ entries: [] });
    claude.readEntriesWithClaude.mockResolvedValue("refused");
    expect(await readVoiceAction("hello")).toEqual({ error: expect.any(String) });
    claude.readEntriesWithClaude.mockRejectedValue(new Error("network"));
    expect(await readVoiceAction("hello")).toEqual({ error: expect.any(String) });
  });

  it("says plainly when the Anthropic account has no credit, or the key isn't valid", async () => {
    claude.readEntriesWithClaude.mockRejectedValue(
      Object.assign(new Error("400 Your credit balance is too low to access the Anthropic API."), { status: 400 }),
    );
    expect(await readVoiceAction("coffee 3.50")).toEqual({ error: expect.stringMatching(/no credit/) });
    claude.readEntriesWithClaude.mockRejectedValue(Object.assign(new Error("401 invalid x-api-key"), { status: 401 }));
    expect(await readVoiceAction("coffee 3.50")).toEqual({ error: expect.stringMatching(/key isn't working/) });
  });

  it("saves every reviewed entry, cash in its own currency, and says what it saved", async () => {
    saveExpense.mockResolvedValueOnce("t1").mockResolvedValueOnce("t2");
    const entries = [
      { name: "Sweet potato", paidWith: "cash", currency: "TWD", amount: 3500, categoryId: GROCERIES, date: "2026-11-21" },
      { name: "Coffee", paidWith: "card", currency: "GBP", amount: 350, categoryId: GROCERIES, date: "2026-11-21" },
    ];
    expect(await saveVoiceEntriesAction(entries)).toEqual({ ids: ["t1", "t2"], tripId: null });
    expect(saveExpense).toHaveBeenNthCalledWith(1, {}, null, expect.objectContaining({ name: "Sweet potato", paidWith: "cash", cash: { currency: "TWD", amount: 3500 } }));
    expect(saveExpense).toHaveBeenNthCalledWith(2, {}, null, expect.objectContaining({ name: "Coffee", amountPence: 350 }));
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it("puts a Trip row in the trip its date falls in, paid from its pot, and an At home row in no trip (R26)", async () => {
    const TRIP = "33333333-3333-4333-8333-333333333333";
    const POT = "44444444-4444-4444-8444-444444444444";
    trips.tripCovering.mockReset().mockResolvedValue({ id: TRIP, fundId: POT });
    saveExpense.mockResolvedValueOnce("t1").mockResolvedValueOnce("t2").mockResolvedValueOnce("t3");
    const entries = [
      { name: "Phone case", paidWith: "card", currency: "GBP", amount: 1299, categoryId: GROCERIES, date: "2026-11-21", place: "trip" },
      { name: "Spotify", paidWith: "card", currency: "GBP", amount: 1199, categoryId: GROCERIES, date: "2026-11-21", place: "home" },
      { name: "Squid", paidWith: "cash", currency: "TWD", amount: 10000, categoryId: GROCERIES, date: "2026-11-21", place: "home" },
    ];
    expect(await saveVoiceEntriesAction(entries)).toEqual({ ids: ["t1", "t2", "t3"], tripId: TRIP });
    expect(saveExpense).toHaveBeenNthCalledWith(1, {}, null, expect.objectContaining({ trip: TRIP, fundId: POT }));
    expect(saveExpense).toHaveBeenNthCalledWith(2, {}, null, expect.objectContaining({ trip: "none", fundId: null }));
    // Money in a foreign currency was spent abroad: always the trip's, whatever the row says.
    expect(saveExpense).toHaveBeenNthCalledWith(3, {}, null, expect.objectContaining({ trip: TRIP }));
  });

  it("pays a Trip row from spending money when the trip's pot can't cover it", async () => {
    const TRIP = "33333333-3333-4333-8333-333333333333";
    const POT = "44444444-4444-4444-8444-444444444444";
    trips.tripCovering.mockReset().mockResolvedValue({ id: TRIP, fundId: POT });
    funds.fundCanPay.mockResolvedValue({ ok: false, name: "Taiwan", balancePence: 0 });
    saveExpense.mockResolvedValueOnce("t1");
    const entries = [{ name: "Camping gear", paidWith: "card", currency: "GBP", amount: 13100, categoryId: GROCERIES, date: "2026-11-21", place: "trip" }];
    expect(await saveVoiceEntriesAction(entries)).toEqual({ ids: ["t1"], tripId: TRIP });
    expect(saveExpense).toHaveBeenCalledWith({}, null, expect.objectContaining({ trip: TRIP, fundId: null }));
  });

  it("stops at an entry that can't be saved and says which, keeping those before it", async () => {
    const entries = [
      { name: "Coffee", paidWith: "card", currency: "GBP", amount: 350, categoryId: GROCERIES, date: "2026-11-21" },
      { name: "Bus", paidWith: "card", currency: "GBP", amount: 200, categoryId: null, date: "2026-11-21" },
    ];
    expect(await saveVoiceEntriesAction(entries)).toEqual({ error: expect.any(String), index: 1, saved: 1 });
  });
});
