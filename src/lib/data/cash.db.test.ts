import { afterEach, describe, expect, it } from "vitest";
import { datesFrom } from "@/db/testDates";
import { createSignedInUser, deleteUser, type TestUser } from "@/db/testClients";
import {
  closeCash,
  deleteCashWithdrawal,
  loadCashSources,
  loadCashView,
  NoCashLeftError,
  saveCashWithdrawal,
  WithdrawalUsedError,
} from "./cash";
import { createCategory } from "./category";
import { loadTransaction, saveExpense } from "./transactions";
import type { Db } from "./types";

/**
 * Cash pots (spec 2026-12-11): withdrawals with their own rate, cash
 * expenses priced oldest withdrawal first, never re-priced by anything else.
 * These call the database functions directly; the data layer is tested on
 * top in the second half of this file.
 */

const at = datesFrom("2026-12-11");
const TODAY = at("2026-12-11");
const users: TestUser[] = [];
afterEach(async () => {
  await Promise.all(users.splice(0).map((u) => deleteUser(u)));
});

async function signIn(): Promise<TestUser & { db: Db; categoryId: string }> {
  const u = await createSignedInUser("cash");
  users.push(u);
  const db = u.client as unknown as Db;
  const categoryId = await createCategory(db, { name: "Eating out", kind: "want" });
  return { ...u, db, categoryId };
}

type Rpc = (fn: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: { code?: string; message: string; details?: string } | null }>;
const rpc = (u: TestUser, fn: string, args: Record<string, unknown>) => (u.client.rpc as unknown as Rpc)(fn, args);

async function withdraw(u: TestUser, local: number, home: number, opts: { date?: string; currency?: string; id?: string } = {}) {
  const { data, error } = await rpc(u, "save_cash_withdrawal", {
    p_id: opts.id ?? null,
    p_date: opts.date ?? at("2026-12-01"),
    p_currency: opts.currency ?? "THB",
    p_local: local,
    p_home: home,
    p_note: null,
  });
  if (error) throw error;
  return data as string;
}

async function spendCash(u: TestUser & { categoryId: string }, local: number, opts: { id?: string; currency?: string; name?: string } = {}) {
  return rpc(u, "save_expense", {
    p_name: opts.name ?? "Lunch",
    p_amount_pence: 1,
    p_date: at("2026-12-02"),
    p_id: opts.id ?? null,
    p_category_id: u.categoryId,
    p_paid_with: "cash",
    p_cash_currency: opts.currency ?? "THB",
    p_cash_amount: local,
  });
}

async function txn(u: TestUser, id: string) {
  const { data, error } = await u.client
    .from("transactions")
    .select("amount_pence, paid_with, cash_currency, cash_amount, fund_id")
    .eq("id", id)
    .single();
  if (error) throw error;
  return data;
}

async function parts(u: TestUser, id: string) {
  const { data, error } = await u.client
    .from("cash_spends")
    .select("withdrawal_id, local_amount, home_amount")
    .eq("transaction_id", id)
    .order("local_amount", { ascending: false });
  if (error) throw error;
  return data;
}

describe("cash withdrawals", () => {
  it("are created, edited and deleted while unused", async () => {
    const u = await signIn();
    const id = await withdraw(u, 500000, 11000);
    await withdraw(u, 600000, 13000, { id });
    const { data } = await u.client.from("cash_withdrawals").select("local_amount, home_amount, currency").eq("id", id).single();
    expect(data).toEqual({ local_amount: 600000, home_amount: 13000, currency: "THB" });
    const del = await rpc(u, "delete_cash_withdrawal", { p_id: id });
    expect(del.error).toBeNull();
    const { data: left } = await u.client.from("cash_withdrawals").select("id");
    expect(left).toEqual([]);
  });

  it("refuse a bad currency or amount", async () => {
    const u = await signIn();
    const bad = await rpc(u, "save_cash_withdrawal", { p_id: null, p_date: TODAY, p_currency: "thb", p_local: 100, p_home: 100, p_note: null });
    expect(bad.error?.code).toBe("22023");
    const zero = await rpc(u, "save_cash_withdrawal", { p_id: null, p_date: TODAY, p_currency: "THB", p_local: 0, p_home: 100, p_note: null });
    expect(zero.error?.code).toBe("22023");
  });

  it("once used, keep their amounts, date and currency, and can't be deleted; the note can change", async () => {
    const u = await signIn();
    const id = await withdraw(u, 500000, 11000);
    expect((await spendCash(u, 20000)).error).toBeNull();
    const change = await rpc(u, "save_cash_withdrawal", { p_id: id, p_date: at("2026-12-01"), p_currency: "THB", p_local: 400000, p_home: 11000, p_note: null });
    expect(change.error?.code).toBe("PT410");
    const del = await rpc(u, "delete_cash_withdrawal", { p_id: id });
    expect(del.error?.code).toBe("PT410");
    const note = await rpc(u, "save_cash_withdrawal", { p_id: id, p_date: at("2026-12-01"), p_currency: "THB", p_local: 500000, p_home: 11000, p_note: "Airport ATM" });
    expect(note.error).toBeNull();
  });
});

describe("cash expenses", () => {
  it("are priced at their withdrawal's rate: 200 of 5,000 THB for £110 is £4.40", async () => {
    const u = await signIn();
    await withdraw(u, 500000, 11000);
    const { data: id, error } = await spendCash(u, 20000);
    expect(error).toBeNull();
    expect(await txn(u, id as string)).toEqual({ amount_pence: 440, paid_with: "cash", cash_currency: "THB", cash_amount: 20000, fund_id: null });
  });

  it("use the oldest withdrawal first and split across two, each part at its own rate, the first exactly used up", async () => {
    const u = await signIn();
    const a = await withdraw(u, 500000, 11000, { date: at("2026-12-01") });
    const b = await withdraw(u, 300000, 7000, { date: at("2026-12-03") });
    const first = await spendCash(u, 490000);
    expect(first.error).toBeNull();
    const { data: id } = await spendCash(u, 30000);
    expect(await parts(u, id as string)).toEqual([
      { withdrawal_id: b, local_amount: 20000, home_amount: 467 },
      { withdrawal_id: a, local_amount: 10000, home_amount: 11000 - 10780 },
    ]);
    expect((await txn(u, id as string)).amount_pence).toBe(220 + 467);
  });

  it("refuse more cash than the pot holds, saying how much is left", async () => {
    const u = await signIn();
    await withdraw(u, 500000, 11000);
    const { error } = await spendCash(u, 500001);
    expect(error?.code).toBe("PT411");
    expect(error?.details).toBe("500000");
    const other = await spendCash(u, 100, { currency: "JPY" });
    expect(other.error?.code).toBe("PT411");
    expect(other.error?.details).toBe("0");
  });

  it("free their own cash when edited, then take it again", async () => {
    const u = await signIn();
    await withdraw(u, 500000, 11000);
    const { data: id } = await spendCash(u, 500000);
    const edited = await spendCash(u, 400000, { id: id as string });
    expect(edited.error).toBeNull();
    expect((await txn(u, id as string)).amount_pence).toBe(8800);
    expect((await spendCash(u, 100000)).error).toBeNull();
  });

  it("give their cash back when deleted", async () => {
    const u = await signIn();
    await withdraw(u, 500000, 11000);
    const { data: id } = await spendCash(u, 500000);
    const { error } = await u.client.from("transactions").delete().eq("id", id as string);
    expect(error).toBeNull();
    expect((await spendCash(u, 500000)).error).toBeNull();
  });

  it("are never re-priced by a later withdrawal or another expense", async () => {
    const u = await signIn();
    await withdraw(u, 500000, 11000, { date: at("2026-12-01") });
    const { data: id } = await spendCash(u, 20000);
    await withdraw(u, 500000, 9000, { date: at("2026-11-01") });
    await spendCash(u, 30000, { name: "Taxi" });
    expect((await txn(u, id as string)).amount_pence).toBe(440);
  });

  it("switch between card and cash on edit", async () => {
    const u = await signIn();
    await withdraw(u, 500000, 11000);
    const { data: id } = await spendCash(u, 20000);
    const toCard = await rpc(u, "save_expense", {
      p_name: "Lunch",
      p_amount_pence: 500,
      p_date: at("2026-12-02"),
      p_id: id,
      p_category_id: u.categoryId,
      p_paid_with: "card",
    });
    expect(toCard.error).toBeNull();
    expect(await txn(u, id as string)).toEqual({ amount_pence: 500, paid_with: "card", cash_currency: null, cash_amount: null, fund_id: null });
    expect(await parts(u, id as string)).toEqual([]);
    expect((await spendCash(u, 20000, { id: id as string })).error).toBeNull();
    expect((await txn(u, id as string)).paid_with).toBe("cash");
  });

  it("can't be paid from a fund or repeat", async () => {
    const u = await signIn();
    await withdraw(u, 500000, 11000);
    const repeat = await rpc(u, "save_expense", {
      p_name: "Lunch",
      p_amount_pence: 1,
      p_date: at("2026-12-02"),
      p_category_id: u.categoryId,
      p_repeat: "monthly",
      p_paid_with: "cash",
      p_cash_currency: "THB",
      p_cash_amount: 100,
    });
    expect(repeat.error?.code).toBe("22023");
  });

  it("card expenses still save as before", async () => {
    const u = await signIn();
    const { data: id, error } = await rpc(u, "save_expense", { p_name: "Train", p_amount_pence: 1250, p_date: at("2026-12-02"), p_category_id: u.categoryId });
    expect(error).toBeNull();
    expect((await txn(u, id as string)).paid_with).toBe("card");
  });
});

describe("leftover cash", () => {
  it("spent but not logged: one cash expense for everything left", async () => {
    const u = await signIn();
    await withdraw(u, 500000, 11000);
    await spendCash(u, 100000);
    const { error } = await rpc(u, "close_cash", {
      p_currency: "THB",
      p_how: "spent",
      p_category_id: u.categoryId,
      p_home_received: null,
      p_today: TODAY,
      p_name: "Cash spent, not logged",
    });
    expect(error).toBeNull();
    const { data } = await u.client.from("transactions").select("amount_pence, cash_amount, date").eq("name", "Cash spent, not logged").single();
    expect(data).toEqual({ amount_pence: 8800, cash_amount: 400000, date: TODAY });
    expect((await spendCash(u, 1)).error?.code).toBe("PT411");
  });

  it("exchanged back: the leftover is written off and a loss is a card expense", async () => {
    const u = await signIn();
    await withdraw(u, 500000, 11000);
    await spendCash(u, 100000);
    const { error } = await rpc(u, "close_cash", {
      p_currency: "THB",
      p_how: "exchanged",
      p_category_id: u.categoryId,
      p_home_received: 8000,
      p_today: TODAY,
      p_name: "Currency exchange",
    });
    expect(error).toBeNull();
    const { data } = await u.client.from("transactions").select("amount_pence, paid_with").eq("name", "Currency exchange").single();
    expect(data).toEqual({ amount_pence: 800, paid_with: "card" });
    const { data: w } = await u.client.from("cash_withdrawals").select("written_off").single();
    expect(w).toEqual({ written_off: 400000 });
    expect((await spendCash(u, 1)).error?.code).toBe("PT411");
  });

  it("exchanged back at a gain records no expense", async () => {
    const u = await signIn();
    await withdraw(u, 500000, 11000);
    const { error } = await rpc(u, "close_cash", {
      p_currency: "THB",
      p_how: "exchanged",
      p_category_id: null,
      p_home_received: 12000,
      p_today: TODAY,
      p_name: "Currency exchange",
    });
    expect(error).toBeNull();
    const { data } = await u.client.from("transactions").select("id");
    expect(data).toEqual([]);
  });

  it("with nothing left is refused", async () => {
    const u = await signIn();
    const { error } = await rpc(u, "close_cash", {
      p_currency: "THB",
      p_how: "spent",
      p_category_id: u.categoryId,
      p_home_received: null,
      p_today: TODAY,
      p_name: "Cash spent, not logged",
    });
    expect(error?.code).toBe("PT412");
  });
});

describe("cash belongs to its owner", () => {
  it("another user can't see or spend it", async () => {
    const owner = await signIn();
    const other = await signIn();
    await withdraw(owner, 500000, 11000);
    const { data } = await other.client.from("cash_withdrawals").select("id");
    expect(data).toEqual([]);
    expect((await spendCash(other, 100)).error?.code).toBe("PT411");
  });
});

describe("cash data layer", () => {
  it("loads pots with what's left, each withdrawal and the cash expenses", async () => {
    const u = await signIn();
    const a = await saveCashWithdrawal(u.db, null, { date: at("2026-12-01"), currency: "THB", localAmount: 500000, homeAmount: 11000 });
    await saveCashWithdrawal(u.db, null, { date: at("2026-12-02"), currency: "JPY", localAmount: 1000000, homeAmount: 5200, note: "Kyoto" });
    const id = await saveExpense(u.db, null, {
      name: "Lunch",
      amountPence: 1,
      date: at("2026-12-02"),
      category: { id: u.categoryId },
      fundId: null,
      paidWith: "cash",
      cash: { currency: "THB", amount: 20000 },
    });
    const view = await loadCashView(u.db);
    expect(view.pots.map((p) => p.currency)).toEqual(["JPY", "THB"]);
    const thb = view.pots[1];
    expect(thb).toMatchObject({ leftLocal: 480000, leftHome: 10560 });
    expect(thb.withdrawals).toEqual([expect.objectContaining({ id: a, leftLocal: 480000, used: true, note: null })]);
    expect(thb.spends).toEqual([{ id, name: "Lunch", date: at("2026-12-02"), local: 20000, home: 440 }]);
    expect(view.pots[0].withdrawals[0]).toMatchObject({ note: "Kyoto", used: false });
  });

  it("saveExpense prices cash, switches an edit to card through the database, and loads the parts", async () => {
    const u = await signIn();
    await saveCashWithdrawal(u.db, null, { date: at("2026-12-01"), currency: "THB", localAmount: 500000, homeAmount: 11000 });
    const base = { name: "Lunch", amountPence: 1, date: at("2026-12-02"), category: { id: u.categoryId }, fundId: null } as const;
    const id = await saveExpense(u.db, null, { ...base, paidWith: "cash", cash: { currency: "THB", amount: 20000 } });
    const loaded = await loadTransaction(u.db, id);
    expect(loaded).toMatchObject({ amountPence: 440, paidWith: "cash", cash: { currency: "THB", amount: 20000 } });
    expect(loaded?.cashParts).toEqual([{ local: 20000, home: 440, withdrawalLocal: 500000, withdrawalHome: 11000 }]);

    await saveExpense(u.db, id, { ...base, amountPence: 450 });
    expect(await loadTransaction(u.db, id)).toMatchObject({ amountPence: 450, paidWith: "card", cash: null, cashParts: [] });
    expect((await loadCashView(u.db)).pots[0].leftLocal).toBe(500000);
  });

  it("the form's sources count an edited expense's own cash as still there", async () => {
    const u = await signIn();
    await saveCashWithdrawal(u.db, null, { date: at("2026-12-01"), currency: "THB", localAmount: 500000, homeAmount: 11000 });
    const id = await saveExpense(u.db, null, {
      name: "All of it",
      amountPence: 1,
      date: at("2026-12-02"),
      category: { id: u.categoryId },
      fundId: null,
      paidWith: "cash",
      cash: { currency: "THB", amount: 500000 },
    });
    expect(await loadCashSources(u.db, null)).toEqual({});
    expect((await loadCashSources(u.db, id)).THB).toEqual([expect.objectContaining({ leftLocal: 500000, leftHome: 11000 })]);
  });

  it("throws NotEnoughCashError with what's left, and WithdrawalUsedError for a used withdrawal", async () => {
    const u = await signIn();
    const w = await saveCashWithdrawal(u.db, null, { date: at("2026-12-01"), currency: "THB", localAmount: 500000, homeAmount: 11000 });
    const base = { name: "Lunch", amountPence: 1, date: at("2026-12-02"), category: { id: u.categoryId }, fundId: null } as const;
    await expect(saveExpense(u.db, null, { ...base, paidWith: "cash", cash: { currency: "THB", amount: 600000 } })).rejects.toMatchObject({
      name: "NotEnoughCashError",
      left: 500000,
      currency: "THB",
    });
    await saveExpense(u.db, null, { ...base, paidWith: "cash", cash: { currency: "THB", amount: 100 } });
    await expect(deleteCashWithdrawal(u.db, w)).rejects.toBeInstanceOf(WithdrawalUsedError);
    await expect(
      saveCashWithdrawal(u.db, w, { date: at("2026-12-01"), currency: "THB", localAmount: 1, homeAmount: 11000 }),
    ).rejects.toBeInstanceOf(WithdrawalUsedError);
  });

  it("closeCash spends the rest, then refuses with NoCashLeftError", async () => {
    const u = await signIn();
    await saveCashWithdrawal(u.db, null, { date: at("2026-12-01"), currency: "THB", localAmount: 500000, homeAmount: 11000 });
    const input = { currency: "THB", how: "spent" as const, categoryId: u.categoryId, homeReceived: null, today: TODAY, name: "Cash spent, not logged" };
    await closeCash(u.db, input);
    expect((await loadCashView(u.db)).pots[0].leftLocal).toBe(0);
    await expect(closeCash(u.db, input)).rejects.toBeInstanceOf(NoCashLeftError);
  });
});
