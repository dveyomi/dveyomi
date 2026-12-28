import { afterEach, describe, expect, it } from "vitest";
import { createSignedInUser, deleteUser, type TestUser } from "@/db/testClients";
import { loadExpensesView } from "./expenses";

const users: TestUser[] = [];
afterEach(async () => {
  await Promise.all(users.splice(0).map((u) => deleteUser(u)));
});

async function signIn(label = "expenses"): Promise<TestUser> {
  const u = await createSignedInUser(label);
  users.push(u);
  // Paydays don't move here: these tests are about what the Expenses tab lists, on dates 'before' (the default) would move.
  const { error } = await u.client.from("profiles").update({ budget_start_day: 25, nonworking_rule: "none" }).eq("user_id", u.id);
  if (error) throw error;
  return u;
}

async function seed() {
  const u = await signIn();
  const cats = await u.client
    .from("categories")
    .insert([
      { name: "Travel", kind: "want" },
      { name: "Groceries", kind: "need" },
    ])
    .select("id, name");
  if (cats.error) throw cats.error;
  const id = (name: string) => cats.data.find((c) => c.name === name)!.id;
  const fund = await u.client.from("funds").insert({ name: "Holiday" }).select("id").single();
  if (fund.error) throw fund.error;
  // Spotify was added by its recurring rule on its due day (R38a); Tesco is a manual expense linked to a rule later.
  const rule = await u.client.from("recurring_rules").insert({ name: "Spotify", category_id: id("Groceries"), frequency: "monthly", anchor_date: "2026-11-03" }).select("id").single();
  if (rule.error) throw rule.error;
  const linked = await u.client.from("recurring_rules").insert({ name: "Tesco", category_id: id("Groceries"), frequency: "monthly", anchor_date: "2026-11-03" }).select("id").single();
  if (linked.error) throw linked.error;
  const ins = await u.client.from("transactions").insert([
    { name: "Flights", amount_pence: 30000, date: "2026-11-12", category_id: id("Travel"), fund_id: fund.data.id },
    { name: "Spotify", amount_pence: 1199, date: "2026-11-03", category_id: id("Groceries"), recurring_rule_id: rule.data.id, source: "recurring", unchecked: true },
    { name: "Tesco", amount_pence: 2500, date: "2026-11-03", category_id: id("Groceries"), recurring_rule_id: linked.data.id, source: "manual" },
    { name: "October shop", amount_pence: 4000, date: "2026-10-02", category_id: id("Groceries") },
    { name: "September", amount_pence: 999, date: "2026-09-30", category_id: id("Groceries") },
    { name: "December", amount_pence: 999, date: "2026-12-01", category_id: id("Groceries") },
  ], { defaultToNull: false });
  if (ins.error) throw ins.error;
  return { u, travel: id("Travel"), groceries: id("Groceries"), fundId: fund.data.id };
}

describe("loadExpensesView", () => {
  it("month range: this and last calendar month's expenses, newest first, with category, fund and whether it was added automatically", async () => {
    const { u, travel, groceries, fundId } = await seed();
    const view = await loadExpensesView(u.client, "2026-11-21", { range: "month", month: null });

    expect(view.range).toBe("month");
    expect(view.window).toEqual({
      month: "2026-11",
      current: { start: "2026-11-01", end: "2026-11-30", nextStart: "2026-12-01" },
      previous: { start: "2026-10-01", end: "2026-10-31", nextStart: "2026-11-01" },
    });
    // Both windows (for the comparison), newest first; September and December are outside.
    expect(view.transactions.map((t) => t.date)).toEqual(["2026-11-12", "2026-11-03", "2026-11-03", "2026-10-02"]);
    expect(view.transactions[0]).toEqual({
      id: expect.any(String),
      name: "Flights",
      amountPence: 30000,
      date: "2026-11-12",
      categoryId: travel,
      categoryName: "Travel",
      categoryKind: "want",
      fundId,
      fundName: "Holiday",
      source: { kind: "fund", fundId, name: "Holiday" },
      automatic: false, debtId: null,
      paidWith: "card",
      cash: null,
    });
    const spotify = view.transactions.find((t) => t.name === "Spotify")!;
    expect(spotify).toMatchObject({ categoryId: groceries, categoryName: "Groceries", fundName: null, source: { kind: "budget" }, automatic: true, debtId: null });
    expect(view.transactions.find((t) => t.name === "Tesco")).toMatchObject({ automatic: false, debtId: null });
    expect(view.categories).toEqual([
      { id: groceries, name: "Groceries", kind: "need", icon: null, colour: null },
      { id: travel, name: "Travel", kind: "want", icon: null, colour: null },
    ]);
  });

  it("period range: the budget period containing today (start day 25) and the one before", async () => {
    const { u } = await seed();
    const view = await loadExpensesView(u.client, "2026-11-21", { range: "period", month: null });
    expect(view.window.current).toEqual({ start: "2026-10-25", end: "2026-11-24", nextStart: "2026-11-25" });
    expect(view.window.previous).toEqual({ start: "2026-09-25", end: "2026-10-24", nextStart: "2026-10-25" });
    expect(view.transactions.map((t) => t.date)).toEqual([
      "2026-11-12",
      "2026-11-03",
      "2026-11-03",
      "2026-10-02",
      "2026-09-30",
    ]);
  });

  it("before setup (A5, R118), a screen that needs a budget gets the calendar month; with one stored, the period", async () => {
    const { u } = await seed();
    const before = await loadExpensesView(u.client, "2026-11-21", { range: "period", month: null, needsBudget: true });
    expect(before.range).toBe("month");
    expect(before.window.current).toEqual({ start: "2026-11-01", end: "2026-11-30", nextStart: "2026-12-01" });
    const period = await u.client.from("budget_periods").insert({ start_date: "2026-10-25", end_date: "2026-11-24", income_pence: 200000, savings_pence: 0 });
    if (period.error) throw period.error;
    const after = await loadExpensesView(u.client, "2026-11-21", { range: "period", month: null, needsBudget: true });
    expect(after.range).toBe("period");
    expect(after.window.current.start).toBe("2026-10-25");
  });

  it("names a trip's own money as the trip, not its fund (FX4s, B7e)", async () => {
    const { u, travel } = await seed();
    const pot = await u.client.from("funds").insert({ name: "Japan pot", kind: "trip" }).select("id").single();
    if (pot.error) throw pot.error;
    const trip = await u.client.from("trips").insert({ name: "Japan", start_date: "2026-11-10", end_date: "2026-11-20", fund_id: pot.data.id });
    if (trip.error) throw trip.error;
    const ins = await u.client.from("transactions").insert({ name: "Ramen", amount_pence: 1200, date: "2026-11-15", category_id: travel, fund_id: pot.data.id });
    if (ins.error) throw ins.error;
    const view = await loadExpensesView(u.client, "2026-11-21", { range: "month", month: null });
    expect(view.transactions.find((t) => t.name === "Ramen")!.source).toEqual({ kind: "trip", fundId: pot.data.id, name: "Japan" });
  });

  it("sees only the signed-in user's expenses", async () => {
    await seed();
    const other = await signIn("expenses-other");
    const view = await loadExpensesView(other.client, "2026-11-21", { range: "month", month: "2026-11" });
    expect(view.transactions).toEqual([]);
    expect(view.categories).toEqual([]);
  });
});
