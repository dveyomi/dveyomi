import { afterEach, describe, expect, it } from "vitest";
import { datesFrom } from "@/db/testDates";
import { admin, createSignedInUser, deleteUser, queryAsPostgres, type TestUser } from "@/db/testClients";
import { loadBudgetView } from "./budget";
import { loadBudgetEditor } from "./budgetEdit";
import { createCategory } from "./category";
import { CategoryShortError, MoveChangedError, moveMoneyToCategory, undoMoveMoneyToCategory } from "./cover";
import { balanceOf, createFund, InsufficientFundsError } from "./funds";
import { createTransaction } from "./transactions";
import type { Db } from "./types";

// D13o Move money into one category (from D2o's ⋯ Move money) and D1m's Undo (R12, R131): money left
// in other categories, or in savings, goes into the one category, in one transaction; Undo puts every
// part back exactly, once (move_money_to_category and undo_move_money_to_category, migration 0035).

const at = datesFrom("2026-12-22");
const TODAY = at("2026-12-22");
const users: TestUser[] = [];
afterEach(async () => {
  await Promise.all(users.splice(0).map((u) => deleteUser(u)));
});

const db = (u: TestUser) => u.client as unknown as Db;

/**
 * This budget (1–31 Dec): £3,000 income, £500 saved. Eating out £160 with £172.40 spent (£12.40 over,
 * D1o), Shopping £120 with £54.30 spent (£65.70 left), Grocery £400 with £312.43 spent. Emergency
 * savings holds £1,900.
 */
async function seed() {
  const u = await createSignedInUser("move");
  users.push(u);
  const set = await u.client.from("profiles").update({ budget_start_day: 1 }).eq("user_id", u.id);
  if (set.error) throw set.error;
  const eating = await createCategory(db(u), { name: "Eating out", kind: "want" });
  const shopping = await createCategory(db(u), { name: "Shopping", kind: "want" });
  const grocery = await createCategory(db(u), { name: "Grocery", kind: "need" });
  const { data: period, error } = await u.client
    .from("budget_periods")
    .insert({ start_date: at("2026-12-01"), end_date: at("2026-12-31"), income_pence: 300000, savings_pence: 50000 })
    .select("id")
    .single();
  if (error) throw error;
  const a = await u.client.from("allocations").insert([
    { period_id: period.id, category_id: eating, amount_pence: 16000 },
    { period_id: period.id, category_id: shopping, amount_pence: 12000 },
    { period_id: period.id, category_id: grocery, amount_pence: 40000 },
  ]);
  if (a.error) throw a.error;
  await createTransaction(db(u), { name: "Dinners", amountPence: 17240, date: at("2026-12-05"), categoryId: eating });
  await createTransaction(db(u), { name: "Shoes", amountPence: 5430, date: at("2026-12-06"), categoryId: shopping });
  await createTransaction(db(u), { name: "Tesco", amountPence: 31243, date: at("2026-12-07"), categoryId: grocery });
  const emergency = await createFund(db(u), { name: "Emergency savings", targetPence: null, targetDate: null });
  const m = await u.client.from("fund_movements").insert({ fund_id: emergency, date: at("2026-12-01"), kind: "contribution", amount_pence: 190000 });
  if (m.error) throw m.error;
  return { u, eating, shopping, grocery, emergency, periodId: period.id as string };
}

async function figures(u: TestUser) {
  const view = await loadBudgetView(db(u), TODAY);
  return { summary: view.summary!, of: (id: string) => view.summary!.categories.find((c) => c.categoryId === id)! };
}

describe("move_money_to_category (D13o) and its Undo (D1m)", () => {
  it("moves £12.40 from Shopping into Eating out: £0.00 left of £172.40 and £53.30 left of £107.60, Left to spend unchanged", async () => {
    const { u, eating, shopping } = await seed();
    const before = await figures(u);
    await moveMoneyToCategory(db(u), TODAY, eating, [{ categoryId: shopping, amountPence: 1240 }]);
    const after = await figures(u);
    expect(after.of(eating).allocatedPence).toBe(17240);
    expect(after.of(eating).leftPence).toBe(0);
    expect(after.of(shopping).allocatedPence).toBe(10760);
    expect(after.of(shopping).leftPence).toBe(5330);
    expect(after.summary.leftToSpendPence).toBe(before.summary.leftToSpendPence);
  });

  it("fills a category that isn't over too (the menu is the same for every category, D2)", async () => {
    const { u, grocery, shopping } = await seed();
    await moveMoneyToCategory(db(u), TODAY, grocery, [{ categoryId: shopping, amountPence: 2000 }]);
    const after = await figures(u);
    expect(after.of(grocery).allocatedPence).toBe(42000);
    expect(after.of(shopping).allocatedPence).toBe(10000);
  });

  it("takes from savings into this budget: the fund goes down and Left to spend goes up by the same", async () => {
    const { u, eating, emergency } = await seed();
    const before = await figures(u);
    await moveMoneyToCategory(db(u), TODAY, eating, [{ fundId: emergency, amountPence: 1240 }]);
    const after = await figures(u);
    expect(after.of(eating).allocatedPence).toBe(17240);
    expect(await balanceOf(db(u), emergency)).toBe(190000 - 1240);
    expect(after.summary.leftToSpendPence).toBe(before.summary.leftToSpendPence + 1240);
  });

  it("Undo puts every part back exactly: the allocations, the fund and Left to spend", async () => {
    const { u, eating, shopping, emergency } = await seed();
    const before = await figures(u);
    const moved = await moveMoneyToCategory(db(u), TODAY, eating, [
      { categoryId: shopping, amountPence: 1000 },
      { fundId: emergency, amountPence: 240 },
    ]);
    await undoMoveMoneyToCategory(db(u), moved);
    const after = await figures(u);
    expect(after.of(eating).allocatedPence).toBe(16000);
    expect(after.of(shopping).allocatedPence).toBe(12000);
    expect(await balanceOf(db(u), emergency)).toBe(190000);
    expect(after.summary.leftToSpendPence).toBe(before.summary.leftToSpendPence);
    // carry_adjustments are append-only: Undo moves the money back out with a 'to_fund' line…
    const adjustments = await admin.from("carry_adjustments").select("amount_pence, reason").eq("user_id", u.id).order("amount_pence");
    expect(adjustments.data).toEqual([
      { amount_pence: -240, reason: "to_fund" },
      { amount_pence: 240, reason: "from_fund" },
    ]);
    // …and D8 shows neither line of an undone move.
    const editor = await loadBudgetEditor(db(u), TODAY);
    expect(editor?.fromSavingsPence).toBe(0);
    expect(editor?.toSavings).toEqual([]);
  });

  it("Undo is refused once the budget has been reviewed or closed: the fund and the budget stay as they are", async () => {
    for (const ended of [{ reviewed_at: new Date().toISOString() }, { closed_unreviewed: true }]) {
      const { u, eating, emergency, periodId } = await seed();
      const moved = await moveMoneyToCategory(db(u), TODAY, eating, [{ fundId: emergency, amountPence: 240 }]);
      const set = await admin.from("budget_periods").update(ended).eq("id", periodId);
      if (set.error) throw set.error;
      const carry = async () => (await admin.from("budget_periods").select("unassigned_carry_pence").eq("id", periodId).single()).data!.unassigned_carry_pence;
      const before = await carry();
      await expect(undoMoveMoneyToCategory(db(u), moved)).rejects.toBeInstanceOf(MoveChangedError);
      expect(await balanceOf(db(u), emergency)).toBe(190000 - 240);
      expect(await carry()).toBe(before);
      const alloc = await admin.from("allocations").select("amount_pence").eq("period_id", periodId).eq("category_id", eating).single();
      expect(alloc.data!.amount_pence).toBe(16240);
    }
  });

  it("Undo twice changes nothing the second time and says it changed", async () => {
    const { u, eating, shopping } = await seed();
    const moved = await moveMoneyToCategory(db(u), TODAY, eating, [{ categoryId: shopping, amountPence: 1240 }]);
    await undoMoveMoneyToCategory(db(u), moved);
    await expect(undoMoveMoneyToCategory(db(u), moved)).rejects.toBeInstanceOf(MoveChangedError);
    expect((await figures(u)).of(shopping).allocatedPence).toBe(12000);
  });

  it("refuses more than a category has left, or than a fund holds, changing nothing", async () => {
    const { u, eating, shopping, emergency } = await seed();
    await expect(moveMoneyToCategory(db(u), TODAY, eating, [{ categoryId: shopping, amountPence: 6571 }])).rejects.toBeInstanceOf(CategoryShortError);
    await expect(moveMoneyToCategory(db(u), TODAY, eating, [{ fundId: emergency, amountPence: 190001 }])).rejects.toBeInstanceOf(InsufficientFundsError);
    const after = await figures(u);
    expect(after.of(eating).allocatedPence).toBe(16000);
    expect(after.of(shopping).allocatedPence).toBe(12000);
  });

  it("refuses the category itself as a source, a repeated source, or a category not in this budget", async () => {
    const { u, eating, shopping } = await seed();
    await expect(moveMoneyToCategory(db(u), TODAY, eating, [{ categoryId: eating, amountPence: 100 }])).rejects.toThrow();
    await expect(
      moveMoneyToCategory(db(u), TODAY, eating, [
        { categoryId: shopping, amountPence: 100 },
        { categoryId: shopping, amountPence: 100 },
      ]),
    ).rejects.toThrow();
    const pets = await createCategory(db(u), { name: "Pets", kind: "want" });
    await expect(moveMoneyToCategory(db(u), TODAY, pets, [{ categoryId: shopping, amountPence: 100 }])).rejects.toThrow();
    expect((await figures(u)).of(shopping).allocatedPence).toBe(12000);
  });

  it("runs as the caller (RLS applies) and only signed-in users may call it", () => {
    for (const fn of ["move_money_to_category", "undo_move_money_to_category"]) {
      const rows = queryAsPostgres(
        `select p.prosecdef as definer, has_function_privilege('anon', p.oid, 'execute') as anon, has_function_privilege('authenticated', p.oid, 'execute') as signed_in from pg_proc p where p.proname = '${fn}'`,
      );
      expect(rows).toEqual([{ definer: false, anon: false, signed_in: true }]);
    }
  });
});
