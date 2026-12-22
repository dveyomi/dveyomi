import { afterEach, describe, expect, it } from "vitest";
import { admin, createSignedInUser, deleteUser, type TestUser } from "@/db/testClients";
import { datesFrom } from "@/db/testDates";
import { divRound } from "@/lib/calc";
import { loadBudgetView } from "./budget";
import { BudgetChangedError, removeCategoryFromBudget, undoRemoveCategoryFromBudget } from "./budgetEdit";

// R138 · Remove from budget, then Undo (Review Focus 3): the category leaves this budget and every
// later one; what it already spent still counts, so Left to spend doesn't change and the daily
// figure goes up by what it held back; Undo brings back every allocation exactly; its past
// expenses never move.

const at = datesFrom("2026-12-21");
const TODAY = at("2026-12-21");

let user: TestUser | undefined;
afterEach(async () => {
  await deleteUser(user);
  user = undefined;
});

async function one<T>(q: PromiseLike<{ data: T | null; error: unknown }>): Promise<T> {
  const { data, error } = await q;
  if (error) throw error;
  return data as T;
}

/** A user in their December budget (1–31 Dec), with November's before it and January's made early. */
async function setUp() {
  const u = (user = await createSignedInUser("remove"));
  const c = u.client;
  const grocery = (await one(c.from("categories").insert({ name: "Grocery", kind: "need" }).select("id").single())) as { id: string };
  const rent = (await one(c.from("categories").insert({ name: "Housing", kind: "need" }).select("id").single())) as { id: string };
  const period = async (start: string, end: string) =>
    ((await one(c.from("budget_periods").insert({ start_date: at(start), end_date: at(end), income_pence: 300000, savings_pence: 50000 }).select("id").single())) as { id: string }).id;
  const november = await period("2026-11-01", "2026-11-30");
  const december = await period("2026-12-01", "2026-12-31");
  const january = await period("2027-01-01", "2027-01-31");
  await one(
    c.from("allocations").insert([
      { period_id: november, category_id: grocery.id, amount_pence: 38000 },
      { period_id: december, category_id: grocery.id, amount_pence: 40000 },
      { period_id: january, category_id: grocery.id, amount_pence: 41000 },
      { period_id: december, category_id: rent.id, amount_pence: 100000 },
      { period_id: january, category_id: rent.id, amount_pence: 100000 },
    ]),
  );
  // £312.43 spent on Grocery this budget (£87.57 still held back), £20 last budget.
  await one(
    c.from("transactions").insert([
      { name: "Tesco", amount_pence: 31243, date: at("2026-12-10"), category_id: grocery.id },
      { name: "Lidl", amount_pence: 2000, date: at("2026-11-12"), category_id: grocery.id },
    ]),
  );
  return { u, grocery: grocery.id, rent: rent.id, november, december, january };
}

async function allocationsOf(categoryId: string) {
  return one(admin.from("allocations").select("period_id, amount_pence").eq("category_id", categoryId).order("period_id"));
}

async function removedFrom(categoryId: string) {
  return ((await one(admin.from("categories").select("removed_from").eq("id", categoryId).single())) as { removed_from: string | null }).removed_from;
}

describe("removeCategoryFromBudget", () => {
  it("Left to spend doesn't change and the daily figure goes up by what the category held back", async () => {
    const { u, grocery } = await setUp();
    const before = (await loadBudgetView(u.client, TODAY)).summary!;
    await removeCategoryFromBudget(u.client, TODAY, grocery);
    const after = (await loadBudgetView(u.client, TODAY)).summary!;
    expect(after.leftToSpendPence).toBe(before.leftToSpendPence);
    expect(after.spentPence).toBe(before.spentPence);
    expect(after.essentialsPence).toBe(before.essentialsPence - 8757);
    expect(after.freeToSpendPence).toBe(before.freeToSpendPence + 8757);
    // The daily figure is free to spend over the days left: up by the £87.57 spread over those days.
    expect(after.daysLeft).toBe(before.daysLeft);
    expect(before.safeToSpendPerDayPence).toBe(divRound(before.freeToSpendPence, before.daysLeft));
    expect(after.safeToSpendPerDayPence).toBe(divRound(before.freeToSpendPence + 8757, before.daysLeft));
    // Its spending still counts, now as a category with no budget.
    expect(after.categories.find((x) => x.categoryId === grocery)).toMatchObject({ spentPence: 31243, allocatedPence: 0 });
  });

  it("drops the allocation from this budget and every later one, keeps the past, and marks it removed from this budget's start", async () => {
    const { u, grocery, rent, november } = await setUp();
    const removed = await removeCategoryFromBudget(u.client, TODAY, grocery);
    expect(await allocationsOf(grocery)).toEqual([{ period_id: november, amount_pence: 38000 }]);
    expect(await removedFrom(grocery)).toBe(at("2026-12-01"));
    expect(removed.allocations.map((a) => a.amountPence).sort()).toEqual([40000, 41000]);
    // Nothing else moves: other categories, and the category's expenses.
    expect((await allocationsOf(rent)).length).toBe(2);
    const txns = await one(admin.from("transactions").select("amount_pence, date, category_id").eq("category_id", grocery).order("date"));
    expect(txns).toEqual([
      { amount_pence: 2000, date: at("2026-11-12"), category_id: grocery },
      { amount_pence: 31243, date: at("2026-12-10"), category_id: grocery },
    ]);
  });

  it("the next budget has no allocation for it", async () => {
    const { u, grocery, rent, january } = await setUp();
    await admin.from("budget_periods").delete().eq("id", january);
    await removeCategoryFromBudget(u.client, TODAY, grocery);
    const next = (await one(u.client.rpc("renew_period", { p_start: at("2027-01-01"), p_end: at("2027-01-31") }))) as { id: string };
    const rows = await one(admin.from("allocations").select("category_id, amount_pence").eq("period_id", next.id));
    expect(rows).toEqual([{ category_id: rent, amount_pence: 100000 }]);
  });

  it("refuses a category that isn't the user's", async () => {
    const { grocery } = await setUp();
    const other = await createSignedInUser("remove-other");
    try {
      await one(other.client.from("budget_periods").insert({ start_date: at("2026-12-01"), end_date: at("2026-12-31"), income_pence: 1, savings_pence: 0 }));
      await expect(removeCategoryFromBudget(other.client, TODAY, grocery)).rejects.toBeInstanceOf(BudgetChangedError);
      expect(await removedFrom(grocery)).toBeNull();
    } finally {
      await deleteUser(other);
    }
  });
});

describe("undoRemoveCategoryFromBudget", () => {
  it("brings back every allocation and the daily figure exactly", async () => {
    const { u, grocery } = await setUp();
    const allocationsBefore = await allocationsOf(grocery);
    const before = (await loadBudgetView(u.client, TODAY)).summary!;
    const removed = await removeCategoryFromBudget(u.client, TODAY, grocery);
    await undoRemoveCategoryFromBudget(u.client, removed);
    expect(await allocationsOf(grocery)).toEqual(allocationsBefore);
    expect(await removedFrom(grocery)).toBeNull();
    expect((await loadBudgetView(u.client, TODAY)).summary).toEqual(before);
  });

  it("refuses a second Undo, changing nothing", async () => {
    const { u, grocery } = await setUp();
    const removed = await removeCategoryFromBudget(u.client, TODAY, grocery);
    await undoRemoveCategoryFromBudget(u.client, removed);
    const allocationsBefore = await allocationsOf(grocery);
    await expect(undoRemoveCategoryFromBudget(u.client, removed)).rejects.toBeInstanceOf(BudgetChangedError);
    expect(await allocationsOf(grocery)).toEqual(allocationsBefore);
  });

  it("puts nothing back in a budget from before the removal", async () => {
    const { u, grocery, november } = await setUp();
    const removed = await removeCategoryFromBudget(u.client, TODAY, grocery);
    const { error } = await u.client.rpc("undo_remove_category_from_budget", {
      p_category_id: grocery,
      p_allocations: [...removed.allocations.map((a) => ({ period_id: a.periodId, amount_pence: a.amountPence })), { period_id: november, amount_pence: 1 }],
    });
    expect(error?.code).toBe("22023");
    expect(await removedFrom(grocery)).toBe(at("2026-12-01"));
  });
});

describe("a removed category brought back by hand", () => {
  it("adding it to this budget again clears removed_from, so the next budget copies it", async () => {
    const { u, grocery, december } = await setUp();
    await removeCategoryFromBudget(u.client, TODAY, grocery);
    await one(u.client.from("allocations").insert({ period_id: december, category_id: grocery, amount_pence: 25000 }));
    expect(await removedFrom(grocery)).toBeNull();
  });
});
