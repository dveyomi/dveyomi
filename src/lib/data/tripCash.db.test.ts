import { afterEach, describe, expect, it } from "vitest";
import { admin, createSignedInUser, deleteUser, type TestUser } from "@/db/testClients";
import { saveCashWithdrawal } from "./cash";
import { createCategory } from "./category";
import { loadSavingView } from "./funds";
import { convertFundToTrip, createTrip, loadTrip, loadTripPlan } from "./trips";
import type { Db } from "./types";

/**
 * Cash taken out with a trip's money (option A, 14 Dec): the pounds come out of the trip's money,
 * so what you buy with that cash is paid from it and stays out of the monthly budget.
 */

const users: TestUser[] = [];
afterEach(async () => {
  await Promise.all(users.splice(0).map((u) => deleteUser(u)));
});

async function signIn() {
  const u = await createSignedInUser("tripcash");
  users.push(u);
  const db = u.client as unknown as Db;
  const categoryId = await createCategory(db, { name: "Eating out", kind: "want" });
  const fund = await u.client.from("funds").insert({ name: "Taiwan", opening_pence: 193000 }).select("id").single();
  if (fund.error) throw fund.error;
  return { u, db, categoryId, fundId: fund.data.id as string };
}

type Rpc = (fn: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>;
async function spendCash(u: TestUser, categoryId: string, local: number, date = "2026-12-06", id: string | null = null) {
  const { data, error } = await (u.client.rpc as unknown as Rpc)("save_expense", {
    p_name: "Night market", p_amount_pence: 1, p_date: date, p_id: id, p_category_id: categoryId,
    p_paid_with: "cash", p_cash_currency: "TWD", p_cash_amount: local,
  });
  if (error) throw error;
  return data as string;
}
async function spendCard(u: TestUser, categoryId: string, pence: number, date = "2026-12-06") {
  const { data, error } = await (u.client.rpc as unknown as Rpc)("save_expense", {
    p_name: "Taxi", p_amount_pence: pence, p_date: date, p_id: null, p_category_id: categoryId, p_paid_with: "card",
  });
  if (error) throw error;
  return data as string;
}
const fundOf = async (u: TestUser, id: string) => (await u.client.from("transactions").select("fund_id").eq("id", id).single()).data!.fund_id;
const balance = async (db: Db, fundId: string) => (await loadSavingView(db, "2026-12-14")).funds.find((f) => f.id === fundId)!.balancePence;

describe("cash taken out with a trip's money", () => {
  it("what you buy with it is paid from the trip's money, not the budget", async () => {
    const { u, db, categoryId, fundId } = await signIn();
    await saveCashWithdrawal(db, null, { date: "2026-12-05", currency: "TWD", localAmount: 500000, homeAmount: 12240, fundId });
    const spend = await spendCash(u, categoryId, 20000);
    expect(await fundOf(u, spend)).toBe(fundId);
    // NT$200 of NT$5,000 bought for £122.40 is £4.90.
    expect(await balance(db, fundId)).toBe(193000 - 490);
  });

  it("cash taken out with budget money stays in the budget", async () => {
    const { u, db, categoryId } = await signIn();
    await saveCashWithdrawal(db, null, { date: "2026-12-05", currency: "TWD", localAmount: 500000, homeAmount: 12240 });
    expect(await fundOf(u, await spendCash(u, categoryId, 20000))).toBeNull();
  });

  it("editing a cash expense keeps it on the trip's money", async () => {
    const { u, db, categoryId, fundId } = await signIn();
    await saveCashWithdrawal(db, null, { date: "2026-12-05", currency: "TWD", localAmount: 500000, homeAmount: 12240, fundId });
    const spend = await spendCash(u, categoryId, 20000);
    await spendCash(u, categoryId, 30000, "2026-12-06", spend);
    expect(await fundOf(u, spend)).toBe(fundId);
  });
});

describe("the server's own account (service role)", () => {
  it("can write cash records and move a withdrawal's money, like the user can", async () => {
    const { u, categoryId, fundId } = await signIn();
    const w = await admin.from("cash_withdrawals").insert({ user_id: u.id, date: "2026-12-05", currency: "TWD", local_amount: 500000, home_amount: 12240 }).select("id").single();
    expect(w.error).toBeNull();
    const t = await admin
      .from("transactions")
      .insert({ user_id: u.id, name: "Night market", amount_pence: 245, date: "2026-12-06", category_id: categoryId, paid_with: "cash", cash_currency: "TWD", cash_amount: 10000 })
      .select("id")
      .single();
    expect(t.error).toBeNull();
    const spend = await admin.from("cash_spends").insert({ user_id: u.id, transaction_id: t.data!.id, withdrawal_id: w.data!.id, local_amount: 10000, home_amount: 245 });
    expect(spend.error).toBeNull();
    const moved = await admin.from("cash_withdrawals").update({ fund_id: fundId }).eq("id", w.data!.id);
    expect(moved.error).toBeNull();
    expect(await fundOf(u, t.data!.id)).toBe(fundId);
  });
});

describe("turning a fund into a trip", () => {
  it("links the money, moves the trip's card and cash spending into it, and records costs paid outside the app", async () => {
    const { u, db, categoryId, fundId } = await signIn();
    const tripId = await createTrip(db, { name: "Taiwan", place: null, startDate: "2026-12-04", endDate: "2027-01-15" });
    const withdrawal = await saveCashWithdrawal(db, null, { date: "2026-12-05", currency: "TWD", localAmount: 500000, homeAmount: 12240 });
    const cash = await spendCash(u, categoryId, 20000);
    const card = await spendCard(u, categoryId, 1500);
    const before = await spendCard(u, categoryId, 999, "2026-12-01");
    await convertFundToTrip(db, { fundId, tripId, transactionIds: [cash, card], alreadyPaid: [{ name: "Flights", amountPence: 69000 }] }, "2026-12-14");

    const trip = (await loadTrip(db, tripId))!;
    expect(trip.fundId).toBe(fundId);
    // All in: what the fund holds now plus what was already paid outside the app.
    expect(trip.budgetPence).toBe(193000 + 69000);
    expect((await u.client.from("funds").select("kind").eq("id", fundId).single()).data!.kind).toBe("trip");
    expect(await fundOf(u, card)).toBe(fundId);
    expect(await fundOf(u, cash)).toBe(fundId);
    expect(await fundOf(u, before)).toBeNull();
    expect((await u.client.from("cash_withdrawals").select("fund_id").eq("id", withdrawal).single()).data!.fund_id).toBe(fundId);
    expect((await loadTripPlan(db, tripId)).costs).toEqual([expect.objectContaining({ name: "Flights", plannedPence: 69000, paidPence: 69000, booked: true })]);
    expect(await balance(db, fundId)).toBe(193000 - 490 - 1500);
  });

  it("can leave what's already spent in the budget", async () => {
    const { u, db, categoryId, fundId } = await signIn();
    const tripId = await createTrip(db, { name: "Taiwan", place: null, startDate: "2026-12-04", endDate: "2027-01-15" });
    const card = await spendCard(u, categoryId, 1500);
    await convertFundToTrip(db, { fundId, tripId, transactionIds: [], alreadyPaid: [] }, "2026-12-14");
    expect(await fundOf(u, card)).toBeNull();
    expect((await loadTrip(db, tripId))!.fundId).toBe(fundId);
  });
});
