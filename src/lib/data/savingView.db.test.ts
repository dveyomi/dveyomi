import { afterEach, describe, expect, it } from "vitest";
import { datesFrom } from "@/db/testDates";
import { createSignedInUser, deleteUser, type TestUser } from "@/db/testClients";
import { addMoneyToFund, confirmSavingsSplit, deleteFund, FundNotEmptyError, loadSavingView, withdrawFromFund } from "./funds";
import type { Db } from "./types";

/**
 * What Saving (F1) and a fund's screen (F3) read beyond the funds: this budget's savings ("+£400.00 this
 * budget"), what each fund got from the last budget's savings ("At £200 a budget"), and each history row's
 * kind ("Budget savings", "Added · From December spending", "Taken out · Car repair").
 */

const at = datesFrom("2026-12-22");
const TODAY = at("2026-12-22");
const users: TestUser[] = [];
afterEach(async () => {
  await Promise.all(users.splice(0).map((u) => deleteUser(u)));
});
const db = (u: TestUser) => u.client as unknown as Db;

async function seed() {
  const u = await createSignedInUser("saving-view");
  users.push(u);
  const periods = await u.client
    .from("budget_periods")
    .insert([
      { start_date: at("2026-10-24"), end_date: at("2026-11-23"), income_pence: 300000, savings_pence: 30000 },
      { start_date: at("2026-11-24"), end_date: at("2026-12-23"), income_pence: 300000, savings_pence: 40000 },
    ])
    .select("id, start_date");
  if (periods.error) throw periods.error;
  const [last, current] = periods.data.toSorted((a, b) => (a.start_date < b.start_date ? -1 : 1)).map((p) => p.id as string);
  const prompts = await u.client.from("savings_prompts").insert([
    { period_id: last, status: "waiting" },
    { period_id: current, status: "waiting" },
  ]);
  if (prompts.error) throw prompts.error;
  const funds = await u.client.from("funds").insert([{ name: "Emergency savings", opening_pence: 100000 }, { name: "Investment", opening_pence: 0 }]).select("id, name");
  if (funds.error) throw funds.error;
  const id = (name: string) => funds.data.find((f) => f.name === name)!.id as string;
  return { u, last, current, emergency: id("Emergency savings"), investment: id("Investment") };
}

describe("loadSavingView for F1 and F3", () => {
  it("says this budget's savings, and what each fund got from the last budget's", async () => {
    const { u, last, emergency, investment } = await seed();
    expect((await loadSavingView(db(u), TODAY)).thisBudgetPence).toBe(40000);
    await confirmSavingsSplit(db(u), last, [
      { fundId: emergency, amountPence: 20000 },
      { fundId: investment, amountPence: 10000 },
    ], TODAY);
    const view = await loadSavingView(db(u), TODAY);
    expect(view.perBudget).toEqual({ [emergency]: 20000, [investment]: 10000 });
  });

  it("names each history row by where the money came from or went", async () => {
    const { u, last, emergency } = await seed();
    await confirmSavingsSplit(db(u), last, [{ fundId: emergency, amountPence: 30000 }], TODAY);
    await addMoneyToFund(db(u), TODAY, emergency, { amountPence: 5000, date: TODAY, note: null }, "elsewhere");
    await withdrawFromFund(db(u), TODAY, emergency, { kind: "withdrawal", amountPence: 25000, date: TODAY, note: "Car repair" }, "out");
    const fund = (await loadSavingView(db(u), TODAY)).funds.find((f) => f.id === emergency)!;
    expect(fund.history.map((h) => [h.label, h.source, h.note]).toSorted()).toEqual(
      [
        ["contribution", "budget", null],
        ["contribution", "added", null],
        ["withdrawal", "withdrawn", "Car repair"],
      ].toSorted(),
    );
  });
});

describe("deleteFund (F2)", () => {
  it("refuses a fund that holds money, and deletes an empty one with its history", async () => {
    const { u, emergency, investment } = await seed();
    await expect(deleteFund(db(u), TODAY, emergency)).rejects.toBeInstanceOf(FundNotEmptyError);
    await addMoneyToFund(db(u), TODAY, investment, { amountPence: 1000, date: TODAY, note: null }, "elsewhere");
    await withdrawFromFund(db(u), TODAY, investment, { kind: "withdrawal", amountPence: 1000, date: TODAY, note: null }, "out");
    await deleteFund(db(u), TODAY, investment);
    expect((await loadSavingView(db(u), TODAY)).funds.map((f) => f.name)).toEqual(["Emergency savings"]);
  });

  it("the delete itself checks the balance, in one step: money added after a check still keeps the fund", async () => {
    const { u, emergency } = await seed();
    // What deleteFund sends: no separate look at the balance first can let a fund holding money go.
    const { error } = await u.client.rpc("delete_fund", { p_fund_id: emergency });
    expect(error?.code).toBe("PT422");
    expect((await loadSavingView(db(u), TODAY)).funds.map((f) => f.id)).toContain(emergency);
  });
});
