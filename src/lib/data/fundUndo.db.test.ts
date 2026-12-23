import { afterEach, describe, expect, it } from "vitest";
import { datesFrom } from "@/db/testDates";
import {
  createSignedInUser,
  deleteUser,
  type TestUser,
} from "@/db/testClients";
import {
  confirmSavingsSplit,
  FundChangeGoneError,
  loadSavingView,
  moveBetweenFunds,
  undoFundChange,
  withdrawFromFund,
} from "./funds";
import { recordLeftover } from "./review";
import type { Db } from "./types";

/**
 * Every move of money in or out of a fund has an Undo on its toast (R131, R132): a withdrawal (FA2), a move
 * to another fund (F2's menu) and this budget's savings moved into funds (F6). Undo puts every penny back
 * where it was, and refuses once the money has moved on.
 */

const at = datesFrom("2026-12-22");
const TODAY = at("2026-12-22");
const users: TestUser[] = [];
afterEach(async () => {
  await Promise.all(users.splice(0).map((u) => deleteUser(u)));
});

const db = (u: TestUser) => u.client as unknown as Db;

/** This budget (£400 savings waiting), Emergency savings holding £1,900 and Investment £100. */
async function seed() {
  const u = await createSignedInUser("fund-undo");
  users.push(u);
  const period = await u.client
    .from("budget_periods")
    .insert({
      start_date: at("2026-11-24"),
      end_date: at("2026-12-23"),
      income_pence: 418623,
      savings_pence: 40000,
    })
    .select("id")
    .single();
  if (period.error) throw period.error;
  const prompt = await u.client
    .from("savings_prompts")
    .insert({ period_id: period.data.id, status: "waiting" });
  if (prompt.error) throw prompt.error;
  const funds = await u.client
    .from("funds")
    .insert([
      { name: "Emergency savings", opening_pence: 190000 },
      { name: "Investment", opening_pence: 10000 },
    ])
    .select("id, name");
  if (funds.error) throw funds.error;
  const id = (name: string) => funds.data.find((f) => f.name === name)!.id;
  return {
    u,
    periodId: period.data.id as string,
    emergency: id("Emergency savings"),
    investment: id("Investment"),
  };
}

const balances = async (u: TestUser) =>
  Object.fromEntries(
    (await loadSavingView(db(u), TODAY)).funds.map((f) => [
      f.name,
      f.balancePence,
    ]),
  );
const carry = async (u: TestUser, periodId: string) =>
  (
    await u.client
      .from("budget_periods")
      .select("unassigned_carry_pence")
      .eq("id", periodId)
      .single()
  ).data!.unassigned_carry_pence;

describe("Withdraw, with an Undo (FA2)", () => {
  it("added to this month's spending money: Undo takes it back out of the budget and into the fund", async () => {
    const { u, periodId, emergency } = await seed();
    const before = await carry(u, periodId);
    const id = await withdrawFromFund(
      db(u),
      TODAY,
      emergency,
      { kind: "withdrawal", amountPence: 10000, date: TODAY, note: null },
      "spending",
    );
    expect(await carry(u, periodId)).toBe(before + 10000);
    expect((await balances(u))["Emergency savings"]).toBe(180000);
    await undoFundChange(db(u), id);
    expect(await carry(u, periodId)).toBe(before);
    expect((await balances(u))["Emergency savings"]).toBe(190000);
    await expect(undoFundChange(db(u), id)).rejects.toThrow();
  });

  it("just taken out: Undo puts it back in the fund and leaves the budget alone", async () => {
    const { u, periodId, emergency } = await seed();
    const before = await carry(u, periodId);
    const id = await withdrawFromFund(
      db(u),
      TODAY,
      emergency,
      {
        kind: "withdrawal",
        amountPence: 25000,
        date: TODAY,
        note: "Car repair",
      },
      "out",
    );
    await undoFundChange(db(u), id);
    expect((await balances(u))["Emergency savings"]).toBe(190000);
    expect(await carry(u, periodId)).toBe(before);
  });
});

describe("Undo refuses once the budget has ended (as 0035's undo does)", () => {
  it("withdrawn into a budget whose leftover is then recorded: Undo is refused and the carry stays", async () => {
    const { u, emergency } = await seed();
    const last = await u.client
      .from("budget_periods")
      .insert({ start_date: at("2026-10-24"), end_date: at("2026-11-23"), income_pence: 100000, savings_pence: 0 })
      .select("id")
      .single();
    if (last.error) throw last.error;
    const withdrawn = await u.client.rpc("withdraw_from_fund", {
      p_fund_id: emergency,
      p_date: at("2026-11-20"),
      p_amount_pence: 10000,
      p_to_period_id: last.data.id,
    });
    if (withdrawn.error) throw withdrawn.error;
    await recordLeftover(db(u), TODAY, last.data.id, { destination: "next_period" });
    const settled = await carry(u, last.data.id);
    await expect(undoFundChange(db(u), withdrawn.data as string)).rejects.toBeInstanceOf(FundChangeGoneError);
    expect(await carry(u, last.data.id)).toBe(settled);
    expect((await balances(u))["Emergency savings"]).toBe(180000);
  });
});

describe("Move to another fund, with an Undo", () => {
  it("Undo puts the money back in the first fund", async () => {
    const { u, emergency, investment } = await seed();
    const id = await moveBetweenFunds(db(u), emergency, investment, {
      amountPence: 5000,
      date: TODAY,
      note: null,
    });
    expect(await balances(u)).toEqual({
      "Emergency savings": 185000,
      Investment: 15000,
    });
    await undoFundChange(db(u), id);
    expect(await balances(u)).toEqual({
      "Emergency savings": 190000,
      Investment: 10000,
    });
  });

  it("refuses once the second fund no longer holds what was moved", async () => {
    const { u, emergency, investment } = await seed();
    const id = await moveBetweenFunds(db(u), emergency, investment, {
      amountPence: 5000,
      date: TODAY,
      note: null,
    });
    await withdrawFromFund(
      db(u),
      TODAY,
      investment,
      { kind: "withdrawal", amountPence: 15000, date: TODAY, note: null },
      "out",
    );
    await expect(undoFundChange(db(u), id)).rejects.toThrow();
    expect(await balances(u)).toEqual({
      "Emergency savings": 185000,
      Investment: 0,
    });
  });
});

describe("Move to funds, with an Undo (F6)", () => {
  it("Undo takes the money back out of every fund, and the savings wait to be moved again", async () => {
    const { u, periodId, emergency, investment } = await seed();
    const id = (await confirmSavingsSplit(
      db(u),
      periodId,
      [
        { fundId: emergency, amountPence: 32000 },
        { fundId: investment, amountPence: 8000 },
      ],
      TODAY,
    ))!;
    expect(await balances(u)).toEqual({
      "Emergency savings": 222000,
      Investment: 18000,
    });
    expect((await loadSavingView(db(u), TODAY)).waiting).toEqual([]);
    await undoFundChange(db(u), id);
    expect(await balances(u)).toEqual({
      "Emergency savings": 190000,
      Investment: 10000,
    });
    const waiting = (await loadSavingView(db(u), TODAY)).waiting;
    expect(waiting.map((w) => [w.periodId, w.savingsPence])).toEqual([
      [periodId, 40000],
    ]);
    // What was just chosen is offered again.
    expect(waiting[0].prefill).toEqual(
      expect.arrayContaining([
        { fundId: emergency, amountPence: 32000 },
        { fundId: investment, amountPence: 8000 },
      ]),
    );
    // And it can be moved again.
    await confirmSavingsSplit(
      db(u),
      periodId,
      [{ fundId: emergency, amountPence: 40000 }],
      TODAY,
    );
    expect((await balances(u))["Emergency savings"]).toBe(230000);
  });

  it("refuses once a fund no longer holds its part", async () => {
    const { u, periodId, emergency, investment } = await seed();
    const id = (await confirmSavingsSplit(
      db(u),
      periodId,
      [
        { fundId: emergency, amountPence: 32000 },
        { fundId: investment, amountPence: 8000 },
      ],
      TODAY,
    ))!;
    await withdrawFromFund(
      db(u),
      TODAY,
      investment,
      { kind: "withdrawal", amountPence: 18000, date: TODAY, note: null },
      "out",
    );
    await expect(undoFundChange(db(u), id)).rejects.toThrow();
    expect((await loadSavingView(db(u), TODAY)).waiting).toEqual([]);
  });

  it("is only the signed-in user's", async () => {
    const { u, emergency } = await seed();
    const other = await createSignedInUser("fund-undo-other");
    users.push(other);
    const id = await withdrawFromFund(
      db(u),
      TODAY,
      emergency,
      { kind: "withdrawal", amountPence: 1000, date: TODAY, note: null },
      "out",
    );
    await expect(undoFundChange(db(other), id)).rejects.toThrow();
    expect((await balances(u))["Emergency savings"]).toBe(189000);
  });
});
