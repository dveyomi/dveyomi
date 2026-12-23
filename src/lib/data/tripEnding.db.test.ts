import { afterEach, describe, expect, it } from "vitest";
import { createSignedInUser, deleteUser, type TestUser } from "@/db/testClients";
import { datesFrom } from "@/db/testDates";
import { loadCashView, saveCashWithdrawal } from "./cash";
import { createCategory } from "./category";
import { ensureCurrentPeriod } from "./ensurePeriod";
import { addMoneyToFund, loadSavingView, undoAddMoneyToFund } from "./funds";
import { answerTripCash, createTrip, loadTrip, loadTripCash, loadTripEnding, moveTripLeftover, undoTripCashAnswer, undoTripLeftover } from "./trips";
import type { Db } from "./types";

/**
 * A trip's ending (0040): the leftover moved and its Undo (H4-2, H4-3), the cash answer and its Undo
 * (H4-8, H4-3c), what the trip says afterwards (H4-5b), and Add money with an Undo (FA1, from H3-10).
 * Undo returns every penny to where it was.
 */

const at = datesFrom("2026-12-22");
const TODAY = at("2026-12-22");
const users: TestUser[] = [];
afterEach(async () => {
  await Promise.all(users.splice(0).map((u) => deleteUser(u)));
});

async function signIn() {
  const u = await createSignedInUser("tripending");
  users.push(u);
  const db = u.client as unknown as Db;
  // A budget around today, for "back into this month's budget" and "from this month's spending money".
  const { error } = await u.client.from("budget_periods").insert({ start_date: at("2026-12-10"), end_date: at("2027-01-09"), income_pence: 300000, savings_pence: 0 });
  if (error) throw error;
  const categoryId = await createCategory(db, { name: "Eating out", kind: "want" });
  const savings = await u.client.from("funds").insert({ name: "Emergency savings", opening_pence: 100000 }).select("id").single();
  if (savings.error) throw savings.error;
  // Taiwan ended yesterday with £158.20 in its pot.
  const tripId = await createTrip(db, { name: "Taiwan", place: null, flag: "🇹🇼", startDate: at("2026-11-08"), endDate: at("2026-12-21"), budgetPence: 323000 });
  const trip = (await loadTrip(db, tripId))!;
  const move = await u.client.from("fund_movements").insert({ fund_id: trip.fundId!, date: at("2026-11-01"), kind: "contribution", amount_pence: 15820 });
  if (move.error) throw move.error;
  return { u, db, categoryId, savingsId: savings.data.id as string, tripId, fundId: trip.fundId! };
}

const balances = async (db: Db) => Object.fromEntries((await loadSavingView(db, TODAY)).funds.map((f) => [f.name, f.balancePence]));

describe("a trip's leftover (H4-2, H4-3)", () => {
  it("moves everything in the pot to a saving fund once, and says where it went", async () => {
    const { db, savingsId, tripId } = await signIn();
    expect(await moveTripLeftover(db, tripId, savingsId, TODAY)).toBe(15820);
    expect(await balances(db)).toEqual({ "Emergency savings": 115820, Taiwan: 0 });
    expect((await loadTripEnding(db, tripId)).leftover).toEqual({ amountPence: 15820, fundName: "Emergency savings" });
    await expect(moveTripLeftover(db, tripId, savingsId, TODAY)).rejects.toThrow();
  });

  it("Undo puts every penny back in the trip's pot and asks again", async () => {
    const { db, savingsId, tripId } = await signIn();
    await moveTripLeftover(db, tripId, savingsId, TODAY);
    await undoTripLeftover(db, tripId);
    expect(await balances(db)).toEqual({ "Emergency savings": 100000, Taiwan: 15820 });
    expect(await loadTrip(db, tripId)).toMatchObject({ leftoverHandledAt: null });
    expect((await loadTripEnding(db, tripId)).leftover).toBeNull();
  });

  it("back into this month's budget raises what's left to spend; Undo takes exactly that back off", async () => {
    const { u, db, tripId } = await signIn();
    const period = (await ensureCurrentPeriod(db, TODAY))!;
    const carry = async () => (await u.client.from("budget_periods").select("unassigned_carry_pence").eq("id", period.id).single()).data!.unassigned_carry_pence;
    const before = await carry();
    await moveTripLeftover(db, tripId, null, TODAY);
    expect(await carry()).toBe(before + 15820);
    expect((await loadTripEnding(db, tripId)).leftover).toEqual({ amountPence: 15820, fundName: null });
    await undoTripLeftover(db, tripId);
    expect(await carry()).toBe(before);
    expect((await balances(db)).Taiwan).toBe(15820);
  });

  it("won't move the leftover of a trip still going", async () => {
    const { db, savingsId } = await signIn();
    const going = await createTrip(db, { name: "Japan", place: null, flag: "🇯🇵", startDate: at("2026-12-22"), endDate: at("2027-01-05"), budgetPence: 100000 });
    await expect(moveTripLeftover(db, going, savingsId, TODAY)).rejects.toThrow();
  });
});

describe("a trip's leftover cash (H4-8, H4-3c)", () => {
  async function withCash() {
    const s = await signIn();
    // NT$1,240 left of NT$5,000 bought for £122.40: £30.36 at the rate it was bought (what's left of the £122.40).
    await saveCashWithdrawal(s.db, null, { date: at("2026-11-08"), currency: "TWD", localAmount: 500000, homeAmount: 12240 });
    const spent = await (s.u.client.rpc as unknown as (fn: string, a: Record<string, unknown>) => Promise<{ error: unknown }>)("save_expense", {
      p_name: "Night market", p_amount_pence: 1, p_date: at("2026-11-10"), p_category_id: s.categoryId, p_paid_with: "cash", p_cash_currency: "TWD", p_cash_amount: 376000,
    });
    if (spent.error) throw spent.error;
    return s;
  }
  const pot = async (db: Db) => (await loadCashView(db)).pots.find((p) => p.currency === "TWD");

  it("I still have it: nothing moves, and the trip says it was kept for the next trip", async () => {
    const { db, tripId } = await withCash();
    await answerTripCash(db, tripId, { currency: "TWD", answer: "kept", categoryId: null, name: null }, TODAY);
    expect(await pot(db)).toMatchObject({ leftLocal: 124000, leftHome: 3036 });
    expect((await loadTripEnding(db, tripId)).cash).toEqual([{ answer: "kept", currency: "TWD", localAmount: 124000, homePence: 3036 }]);
    await undoTripCashAnswer(db, tripId, "TWD");
    expect((await loadTripEnding(db, tripId)).cash).toEqual([]);
  });

  it("I changed it back: the pot empties; Undo puts the same cash back", async () => {
    const { db, tripId } = await withCash();
    await answerTripCash(db, tripId, { currency: "TWD", answer: "exchanged", categoryId: null, name: null }, TODAY);
    expect((await pot(db))?.leftLocal ?? 0).toBe(0);
    await undoTripCashAnswer(db, tripId, "TWD");
    expect(await pot(db)).toMatchObject({ leftLocal: 124000, leftHome: 3036 });
  });

  it("I spent it: one cash expense on the trip's last day; Undo deletes it and the cash is back", async () => {
    const { u, db, tripId, categoryId } = await withCash();
    await answerTripCash(db, tripId, { currency: "TWD", answer: "spent", categoryId, name: "Leftover cash" }, TODAY);
    const rows = (await u.client.from("transactions").select("name, date, amount_pence").eq("name", "Leftover cash")).data!;
    expect(rows).toEqual([{ name: "Leftover cash", date: at("2026-12-21"), amount_pence: 3036 }]);
    await undoTripCashAnswer(db, tripId, "TWD");
    expect((await u.client.from("transactions").select("id").eq("name", "Leftover cash")).data).toEqual([]);
    expect(await pot(db)).toMatchObject({ leftLocal: 124000, leftHome: 3036 });
  });
});

describe("a trip's cash in several currencies, and cash that isn't the trip's", () => {
  it("lists each currency's cash; each is answered and undone on its own", async () => {
    const { db, tripId } = await signIn();
    await saveCashWithdrawal(db, null, { date: at("2026-11-08"), currency: "TWD", localAmount: 124000, homeAmount: 3036 });
    await saveCashWithdrawal(db, null, { date: at("2026-12-01"), currency: "VND", localAmount: 20000000, homeAmount: 6000 });
    expect(await loadTripCash(db, tripId)).toEqual([
      { currency: "VND", leftLocal: 20000000, leftHomePence: 6000 },
      { currency: "TWD", leftLocal: 124000, leftHomePence: 3036 },
    ]);
    await answerTripCash(db, tripId, { currency: "TWD", answer: "kept", categoryId: null, name: null }, TODAY);
    expect((await loadTripCash(db, tripId)).map((c) => c.currency)).toEqual(["VND"]);
    await answerTripCash(db, tripId, { currency: "VND", answer: "exchanged", categoryId: null, name: null }, TODAY);
    expect(await loadTripCash(db, tripId)).toEqual([]);
    expect((await loadTripEnding(db, tripId)).cash.map((c) => [c.currency, c.answer])).toEqual([
      ["TWD", "kept"],
      ["VND", "exchanged"],
    ]);
    await undoTripCashAnswer(db, tripId, "VND");
    expect((await loadTripEnding(db, tripId)).cash.map((c) => c.currency)).toEqual(["TWD"]);
    expect((await loadTripCash(db, tripId)).map((c) => [c.currency, c.leftLocal])).toEqual([["VND", 20000000]]);
  });

  it("cash bought before the trip, not with its money and not spent on it, stays out of its answer", async () => {
    const { db, tripId } = await signIn();
    const pot = async () => (await loadCashView(db)).pots.find((p) => p.currency === "TWD");
    // NT$2,000 left from a trip in October, and NT$1,240 taken out in Taiwan.
    await saveCashWithdrawal(db, null, { date: at("2026-10-02"), currency: "TWD", localAmount: 200000, homeAmount: 5000 });
    await saveCashWithdrawal(db, null, { date: at("2026-11-20"), currency: "TWD", localAmount: 124000, homeAmount: 3036 });
    expect(await loadTripCash(db, tripId)).toEqual([{ currency: "TWD", leftLocal: 124000, leftHomePence: 3036 }]);
    await answerTripCash(db, tripId, { currency: "TWD", answer: "exchanged", categoryId: null, name: null }, TODAY);
    expect(await pot()).toMatchObject({ leftLocal: 200000, leftHome: 5000 });
    expect((await loadTripEnding(db, tripId)).cash).toEqual([{ answer: "exchanged", currency: "TWD", localAmount: 124000, homePence: 3036 }]);
  });

  it("I spent it books only the trip's cash, and Undo puts that cash back", async () => {
    const { u, db, tripId, categoryId } = await signIn();
    const pot = async () => (await loadCashView(db)).pots.find((p) => p.currency === "TWD");
    await saveCashWithdrawal(db, null, { date: at("2026-10-02"), currency: "TWD", localAmount: 200000, homeAmount: 5000 });
    await saveCashWithdrawal(db, null, { date: at("2026-11-20"), currency: "TWD", localAmount: 124000, homeAmount: 3036 });
    await answerTripCash(db, tripId, { currency: "TWD", answer: "spent", categoryId, name: "Leftover cash" }, TODAY);
    const rows = (await u.client.from("transactions").select("amount_pence, cash_amount").eq("name", "Leftover cash")).data!;
    expect(rows).toEqual([{ amount_pence: 3036, cash_amount: 124000 }]);
    expect(await pot()).toMatchObject({ leftLocal: 200000, leftHome: 5000 });
    await undoTripCashAnswer(db, tripId, "TWD");
    expect(await pot()).toMatchObject({ leftLocal: 324000, leftHome: 8036 });
  });

  it("cash taken out with the trip's money counts, whatever its date", async () => {
    const { db, tripId, fundId } = await signIn();
    await saveCashWithdrawal(db, null, { date: at("2026-11-01"), currency: "TWD", localAmount: 124000, homeAmount: 3036, fundId });
    expect(await loadTripCash(db, tripId)).toEqual([{ currency: "TWD", leftLocal: 124000, leftHomePence: 3036 }]);
  });

  it("cash kept from an earlier trip and spent on this one is this trip's now", async () => {
    const { u, db, tripId, categoryId } = await signIn();
    await saveCashWithdrawal(db, null, { date: at("2026-10-02"), currency: "TWD", localAmount: 200000, homeAmount: 5000 });
    const spent = await (u.client.rpc as unknown as (fn: string, a: Record<string, unknown>) => Promise<{ error: unknown }>)("save_expense", {
      p_name: "Night market", p_amount_pence: 1, p_date: at("2026-11-10"), p_category_id: categoryId, p_paid_with: "cash", p_cash_currency: "TWD", p_cash_amount: 50000,
    });
    if (spent.error) throw spent.error;
    expect(await loadTripCash(db, tripId)).toEqual([{ currency: "TWD", leftLocal: 150000, leftHomePence: 3750 }]);
  });
});

describe("Add money to a fund, with an Undo (FA1)", () => {
  it("from this month's spending money: Undo takes it out of the fund and back into the budget", async () => {
    const { u, db, fundId } = await signIn();
    const period = (await ensureCurrentPeriod(db, TODAY))!;
    const carry = async () => (await u.client.from("budget_periods").select("unassigned_carry_pence").eq("id", period.id).single()).data!.unassigned_carry_pence;
    const before = await carry();
    const id = await addMoneyToFund(db, TODAY, fundId, { amountPence: 10000, date: TODAY, note: null }, "spending");
    expect(await carry()).toBe(before - 10000);
    expect((await balances(db)).Taiwan).toBe(25820);
    await undoAddMoneyToFund(db, id);
    expect(await carry()).toBe(before);
    expect((await balances(db)).Taiwan).toBe(15820);
    await expect(undoAddMoneyToFund(db, id)).rejects.toThrow();
  });

  it("money I already had: Undo takes it out of the fund only", async () => {
    const { db, fundId } = await signIn();
    const id = await addMoneyToFund(db, TODAY, fundId, { amountPence: 10000, date: TODAY, note: null }, "elsewhere");
    await undoAddMoneyToFund(db, id);
    expect((await balances(db)).Taiwan).toBe(15820);
  });
});
