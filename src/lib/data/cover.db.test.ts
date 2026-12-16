import { afterEach, describe, expect, it } from "vitest";
import { datesFrom } from "@/db/testDates";
import { admin, createSignedInUser, deleteUser, queryAsPostgres, type TestUser } from "@/db/testClients";
import { loadBudgetView } from "./budget";
import { loadBudgetEditor } from "./budgetEdit";
import { createCategory } from "./category";
import { CategoryShortError, CoverChangedError, coverOverspend, loadCoverPlan } from "./cover";
import { createDebt } from "./debts";
import { balanceOf, createFund, FundNotFoundError, InsufficientFundsError } from "./funds";
import { createTransaction } from "./transactions";
import type { Db } from "./types";

// D13 Cover the overspend: money left in other categories, or in savings, moves into the categories
// that went over, in one transaction (cover_overspend, migration 0022).

const at = datesFrom("2026-12-15");
const TODAY = at("2026-12-15");
const users: TestUser[] = [];
afterEach(async () => {
  await Promise.all(users.splice(0).map((u) => deleteUser(u)));
});

const db = (u: TestUser) => u.client as unknown as Db;

/**
 * This budget (1–31 Dec): £3,000 income, £500 saved, £2,500 given out:
 * Eating out £160 with £244.20 spent (£84.20 over), Shopping £120 with £54.30 spent (£65.70 left),
 * Grocery £2,220 with nothing spent. Emergency savings holds £1,900.
 */
async function seed() {
  const u = await createSignedInUser("cover");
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
    { period_id: period.id, category_id: grocery, amount_pence: 222000 },
  ]);
  if (a.error) throw a.error;
  await createTransaction(db(u), { name: "Dinners", amountPence: 24420, date: at("2026-12-05"), categoryId: eating });
  await createTransaction(db(u), { name: "Shoes", amountPence: 5430, date: at("2026-12-06"), categoryId: shopping });
  const emergency = await createFund(db(u), { name: "Emergency savings", targetPence: null, targetDate: null });
  const m = await u.client.from("fund_movements").insert({ fund_id: emergency, date: at("2026-12-01"), kind: "contribution", amount_pence: 190000 });
  if (m.error) throw m.error;
  return { u, eating, shopping, grocery, emergency, periodId: period.id as string };
}

async function figures(u: TestUser) {
  const view = await loadBudgetView(db(u), TODAY);
  return { summary: view.summary!, of: (id: string) => view.summary!.categories.find((c) => c.categoryId === id)! };
}

describe("cover_overspend (D13)", () => {
  it("moves a category's money left into the one that went over: one down, the other up, Left to spend unchanged", async () => {
    const { u, eating, shopping } = await seed();
    const before = (await figures(u)).summary.leftToSpendPence;
    await coverOverspend(db(u), TODAY, [{ categoryId: shopping, amountPence: 6570 }]);
    const after = await figures(u);
    expect(after.of(shopping).allocatedPence).toBe(12000 - 6570);
    expect(after.of(eating).allocatedPence).toBe(16000 + 6570);
    expect(after.of(eating).overPence).toBe(8420 - 6570);
    expect(after.summary.leftToSpendPence).toBe(before);
  });

  it("covers the rest from savings in the same move, so the category is no longer over", async () => {
    const { u, eating, shopping, emergency } = await seed();
    const before = (await figures(u)).summary.leftToSpendPence;
    await coverOverspend(db(u), TODAY, [
      { categoryId: shopping, amountPence: 6570 },
      { fundId: emergency, amountPence: 1850 },
    ]);
    const after = await figures(u);
    expect(after.of(eating).overPence).toBe(0);
    expect(after.of(eating).allocatedPence).toBe(16000 + 8420);
    expect(after.summary.leftToSpendPence).toBe(before + 1850);
    expect(await balanceOf(db(u), emergency)).toBe(190000 - 1850);
    // D8 shows it as From savings, never as left over from the last budget.
    expect((await loadBudgetEditor(db(u), TODAY))!.fromSavingsPence).toBe(1850);
  });

  it("after a £70.60 cover from savings the budget isn't over-allocated: the fund money counts in the totals", async () => {
    const { u, eating, shopping, emergency } = await seed();
    await coverOverspend(db(u), TODAY, [
      { categoryId: shopping, amountPence: 1360 },
      { fundId: emergency, amountPence: 7060 },
    ]);
    const after = await figures(u);
    expect(after.of(eating).overPence).toBe(0);
    // Allocations now come to £2,570.60 against £2,500 of income − savings plus £70.60 from savings.
    expect(after.summary.overAllocatedPence).toBe(0);
    expect(after.summary.unallocatedPence).toBe(0);
  });

  it("refuses all of it, changing nothing, when one source is short", async () => {
    const { u, eating, shopping, emergency } = await seed();
    await expect(
      coverOverspend(db(u), TODAY, [
        { categoryId: shopping, amountPence: 1000 },
        { fundId: emergency, amountPence: 200000 },
      ]),
    ).rejects.toBeInstanceOf(InsufficientFundsError);
    await expect(coverOverspend(db(u), TODAY, [{ categoryId: shopping, amountPence: 6571 }])).rejects.toBeInstanceOf(CategoryShortError);
    const after = await figures(u);
    expect(after.of(shopping).allocatedPence).toBe(12000);
    expect(after.of(eating).allocatedPence).toBe(16000);
    expect(await balanceOf(db(u), emergency)).toBe(190000);
  });

  it("refuses more than the categories went over, an over category as a source, or a repeated source", async () => {
    const { u, eating, shopping, grocery } = await seed();
    await expect(coverOverspend(db(u), TODAY, [{ categoryId: grocery, amountPence: 8421 }])).rejects.toBeInstanceOf(CoverChangedError);
    await expect(coverOverspend(db(u), TODAY, [{ categoryId: eating, amountPence: 100 }])).rejects.toBeInstanceOf(CategoryShortError);
    await expect(
      coverOverspend(db(u), TODAY, [
        { categoryId: shopping, amountPence: 100 },
        { categoryId: shopping, amountPence: 100 },
      ]),
    ).rejects.toThrow();
  });

  it("refuses a today more than a day from the database's", async () => {
    const { u, shopping } = await seed();
    await expect(coverOverspend(db(u), at("2026-11-01"), [{ categoryId: shopping, amountPence: 100 }])).rejects.toThrow();
  });
  it("refuses a trip's own money: only savings can cover an overspend", async () => {
    const { u, emergency } = await seed();
    const k = await u.client.from("funds").update({ kind: "trip" }).eq("id", emergency);
    if (k.error) throw k.error;
    await expect(coverOverspend(db(u), TODAY, [{ fundId: emergency, amountPence: 100 }])).rejects.toBeInstanceOf(FundNotFoundError);
    expect(await balanceOf(db(u), emergency)).toBe(190000);
  });

  it("treats another user's category as a category with nothing left, and another user's fund as unknown", async () => {
    const mine = await seed();
    const theirs = await seed();
    await expect(coverOverspend(db(mine.u), TODAY, [{ categoryId: theirs.shopping, amountPence: 100 }])).rejects.toEqual(new CategoryShortError(0));
    await expect(coverOverspend(db(mine.u), TODAY, [{ fundId: theirs.emergency, amountPence: 100 }])).rejects.toBeInstanceOf(FundNotFoundError);
    expect(await balanceOf(db(theirs.u), theirs.emergency)).toBe(190000);
  });

  it("refuses a caller who isn't signed in", async () => {
    const { periodId, shopping } = await seed();
    const { error } = await admin.rpc("cover_overspend", {
      p_period_id: periodId,
      p_today: TODAY,
      p_parts: [{ category_id: shopping, amount_pence: 100 }],
    });
    expect(error?.code).toBe("42501");
  });

  it("runs as the caller (RLS applies) and only signed-in users may call it", () => {
    const rows = queryAsPostgres<{ anon: boolean; authenticated: boolean; public: boolean; definer: boolean; config: string[] }>(
      `select has_function_privilege('anon', p.oid, 'execute') as anon,
              has_function_privilege('authenticated', p.oid, 'execute') as authenticated,
              exists (select 1 from aclexplode(p.proacl) a where a.grantee = 0) as public,
              p.prosecdef as definer,
              p.proconfig as config
       from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'public' and p.proname = 'cover_overspend'`,
    );
    expect(rows).toEqual([{ anon: false, authenticated: true, public: false, definer: false, config: ['search_path=""'] }]);
  });
});

/** A monthly payment in a category from `anchor`, optionally paying a debt and ending on `end`. */
async function rule(u: TestUser, categoryId: string, pence: number, anchor: string, more: { debt_id?: string; end_date?: string } = {}) {
  const r = await u.client.from("recurring_rules").insert({ name: "Payment", category_id: categoryId, frequency: "monthly", anchor_date: anchor, ...more }).select("id").single();
  if (r.error) throw r.error;
  const p = await u.client.from("recurring_prices").insert({ rule_id: r.data.id, effective_from: anchor, amount_pence: pence });
  if (p.error) throw p.error;
}

describe("loadCoverPlan (D13's sources)", () => {
  it("offers a category's money less its bills still due, and nothing from one paying an active debt", async () => {
    const { u, shopping, grocery } = await seed();
    await rule(u, shopping, 2000, at("2026-12-20"));
    const debt = await createDebt(db(u), { name: "Clearpay", owedPence: 16000, payBy: null, monthlyPence: 4000, icon: null, colour: null });
    await rule(u, grocery, 4000, at("2026-12-28"), { debt_id: debt });
    const { plan } = (await loadCoverPlan(db(u), TODAY))!;
    expect(plan.sources).toEqual([{ categoryId: shopping, leftPence: 6570, freePence: 4570 }]);
  });

  it("offers a category again once its debt payment has ended", async () => {
    const { u, grocery } = await seed();
    const debt = await createDebt(db(u), { name: "Clearpay", owedPence: 16000, payBy: null, monthlyPence: 4000, icon: null, colour: null });
    await rule(u, grocery, 4000, at("2026-10-01"), { debt_id: debt, end_date: at("2026-11-01") });
    const { plan } = (await loadCoverPlan(db(u), TODAY))!;
    expect(plan.sources.map((s) => s.categoryId)).toContain(grocery);
  });
});
