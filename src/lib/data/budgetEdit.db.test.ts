import { afterEach, describe, expect, it } from "vitest";
import { admin, createSignedInUser, deleteUser, queryAsPostgres, type TestUser } from "@/db/testClients";
import {
  CategoryInUseError,
  NameTakenError,
  categoryUse,
  deleteCategory,
  loadBudgetEditor,
  removeCategoryFromBudget,
  renameCategory,
  saveBudget,
  type BudgetEditInput,
} from "./budgetEdit";
import { ensureCurrentPeriod } from "./ensurePeriod";
import { leftOverFromLast } from "@/lib/calc/budget";
import { loadBudgetView } from "./budget";
import { addMoneyToFund, createFund } from "./funds";
import type { Db } from "./types";

// Fixed dates on purpose (start-day maths on fixed months; nothing here checks today). Listed in src/db/testDates.test.ts.
const TODAY = "2026-11-21";

let users: TestUser[] = [];
afterEach(async () => {
  await Promise.all(users.map((u) => deleteUser(u)));
  users = [];
});

async function signIn(startDay = 1): Promise<TestUser> {
  const u = await createSignedInUser("edit");
  users.push(u);
  // Paydays don't move here: these tests are about editing budgets and start-day maths, on dates 'before' (the default) would move.
  const { error } = await u.client.from("profiles").update({ budget_start_day: startDay, nonworking_rule: "none" }).eq("user_id", u.id);
  if (error) throw error;
  return u;
}

async function insertCategory(u: TestUser, name: string, kind: "need" | "want"): Promise<string> {
  const { data, error } = await u.client.from("categories").insert({ name, kind }).select("id").single();
  if (error) throw error;
  return data.id;
}

async function insertPeriod(
  u: TestUser,
  start: string,
  end: string,
  allocations: Record<string, number>,
  money: { income?: number; savings?: number } = {},
): Promise<string> {
  const { data, error } = await u.client
    .from("budget_periods")
    .insert({ start_date: start, end_date: end, income_pence: money.income ?? 300000, savings_pence: money.savings ?? 50000 })
    .select("id")
    .single();
  if (error) throw error;
  const rows = Object.entries(allocations).map(([category_id, amount_pence]) => ({
    period_id: data.id,
    category_id,
    amount_pence,
  }));
  if (rows.length) {
    const ins = await u.client.from("allocations").insert(rows);
    if (ins.error) throw ins.error;
  }
  return data.id;
}

async function periods(u: TestUser) {
  const { data, error } = await admin
    .from("budget_periods")
    .select("id, start_date, end_date, income_pence, savings_pence")
    .eq("user_id", u.id)
    .order("start_date");
  if (error) throw error;
  return data;
}

async function allocationsOf(periodId: string): Promise<Record<string, number>> {
  const { data, error } = await admin.from("allocations").select("category_id, amount_pence").eq("period_id", periodId);
  if (error) throw error;
  return Object.fromEntries(data.map((a) => [a.category_id, a.amount_pence]));
}

async function categoriesOf(u: TestUser) {
  const { data, error } = await admin.from("categories").select("id, name, kind").eq("user_id", u.id).order("name");
  if (error) throw error;
  return data;
}

async function promptsOf(u: TestUser) {
  const { data, error } = await admin.from("savings_prompts").select("period_id, status").eq("user_id", u.id);
  if (error) throw error;
  return data;
}

/** A user with a past October and a current November budget: Rent and Groceries (needs), Eating out (want). */
async function seeded() {
  const u = await signIn();
  const rent = await insertCategory(u, "Rent", "need");
  const food = await insertCategory(u, "Groceries", "need");
  const fun = await insertCategory(u, "Eating out", "want");
  const oct = await insertPeriod(u, "2026-10-01", "2026-10-31", { [rent]: 150000, [food]: 40000, [fun]: 20000 });
  const nov = await insertPeriod(u, "2026-11-01", "2026-11-30", { [rent]: 150000, [food]: 40000, [fun]: 20000 });
  return { u, rent, food, fun, oct, nov };
}

function edit(
  ids: { rent: string; food: string; fun: string },
  over: Partial<BudgetEditInput> = {},
): BudgetEditInput {
  return {
    incomePence: 320000,
    savingsPence: 60000,
    scope: "this",
    categories: [
      { id: ids.rent, name: "Rent", kind: "need", amountPence: 155000 },
      { id: ids.food, name: "Groceries", kind: "need", amountPence: 45000 },
      { id: ids.fun, name: "Eating out", kind: "want", amountPence: 20000 },
    ],
    ...over,
  };
}

describe("budget edit functions", () => {
  it("run as the caller (RLS applies) and only signed-in users may call them", () => {
    const rows = queryAsPostgres<{ name: string; definer: boolean; anon: boolean; authenticated: boolean; path: string }>(`
      select n.nspname || '.' || p.proname as name, p.prosecdef as definer,
             has_function_privilege('anon', p.oid, 'execute') as anon,
             has_function_privilege('authenticated', p.oid, 'execute') as authenticated,
             array_to_string(p.proconfig, ',') as path
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where (n.nspname = 'public' and p.proname in ('save_budget', 'remove_from_budget', 'delete_category'))
         or (n.nspname = 'private' and p.proname = 'edit_targets')
      order by 1`);
    expect(rows).toEqual(
      ["private.edit_targets", "public.delete_category", "public.remove_from_budget", "public.save_budget"].map((name) => ({
        name,
        definer: false,
        anon: false,
        authenticated: true,
        path: 'search_path=""',
      })),
    );
  });

  it("keeps the private schema out of anon's reach and out of the Data API", async () => {
    const [row] = queryAsPostgres<{ anon: boolean }>(`select has_schema_privilege('anon', 'private', 'usage') as anon`);
    expect(row.anon).toBe(false);
    const u = await signIn();
    const { error } = await u.client.schema("private").rpc("edit_targets", {
      p_period_id: crypto.randomUUID(),
      p_next_end: "2026-12-31",
      p_scope: "this",
    });
    expect(error?.code).toBe("PGRST106");
  });
});

describe("loadBudgetEditor", () => {
  it("returns the current period and its figures, no next period yet, and the categories outside the budget", async () => {
    const { u, rent, food, fun, nov } = await seeded();
    const gifts = await insertCategory(u, "Gifts", "want");
    const editor = await loadBudgetEditor(u.client, TODAY);
    expect(editor?.current.id).toBe(nov);
    expect(editor?.next).toBeNull();
    expect(editor?.budget).toEqual({
      incomePence: 300000,
      savingsPence: 50000,
      categories: [
        { id: fun, name: "Eating out", kind: "want", amountPence: 20000 },
        { id: food, name: "Groceries", kind: "need", amountPence: 40000 },
        { id: rent, name: "Rent", kind: "need", amountPence: 150000 },
      ],
    });
    expect(editor?.nextBudget).toBeNull();
    expect(editor?.nextDiffers).toBe(false);
    expect(editor?.outside).toEqual([{ id: gifts, name: "Gifts", kind: "want" }]);
    expect(editor?.fromSavingsPence).toBe(0);
  });

  it("returns a pre-created next period's own figures and whether they differ", async () => {
    const { u, rent, food, fun } = await seeded();
    const dec = await insertPeriod(u, "2026-12-01", "2026-12-31", { [rent]: 160000, [food]: 40000, [fun]: 20000 });
    const editor = await loadBudgetEditor(u.client, TODAY);
    expect(editor?.next?.id).toBe(dec);
    expect(editor?.nextBudget).toEqual({
      incomePence: 300000,
      savingsPence: 50000,
      categories: [
        { id: fun, name: "Eating out", kind: "want", amountPence: 20000 },
        { id: food, name: "Groceries", kind: "need", amountPence: 40000 },
        { id: rent, name: "Rent", kind: "need", amountPence: 160000 },
      ],
    });
    expect(editor?.nextDiffers).toBe(true);
  });

  it("a next period with the same figures does not differ", async () => {
    const { u, rent, food, fun } = await seeded();
    await insertPeriod(u, "2026-12-01", "2026-12-31", { [rent]: 150000, [food]: 40000, [fun]: 20000 });
    expect((await loadBudgetEditor(u.client, TODAY))?.nextDiffers).toBe(false);
  });

  it("returns null for a user with no budget", async () => {
    const u = await signIn();
    expect(await loadBudgetEditor(u.client, TODAY)).toBeNull();
  });
});

describe("loadBudgetEditor after money moved to savings mid-budget (D8s, to_fund)", () => {
  it("shows £50 to savings on its own row, and Left over stays £373.83, not £323.83 and not an overspend", async () => {
    const u = await signIn();
    const nov = await insertPeriod(u, "2026-11-01", "2026-11-30", {}, { income: 428623, savings: 40000 });
    const carry = await admin.from("budget_periods").update({ unassigned_carry_pence: 37383 }).eq("id", nov);
    if (carry.error) throw carry.error;
    const db = u.client as unknown as Db;
    const emergency = await createFund(db, { name: "Emergency savings", targetPence: null, targetDate: null });
    await addMoneyToFund(db, TODAY, emergency, { amountPence: 5000, date: TODAY, note: null }, "spending");

    const editor = (await loadBudgetEditor(db, TODAY))!;
    const summary = (await loadBudgetView(db, TODAY)).summary!;
    expect(editor.fromSavingsPence).toBe(0);
    expect(editor.toSavingsPence).toBe(5000);
    expect(editor.toSavings).toEqual([{ name: "Emergency savings", amountPence: 5000 }]);
    const leftOver = leftOverFromLast(summary, editor.fromSavingsPence, editor.toSavingsPence);
    expect(leftOver).toBe(37383);
    const spendingMoney =
      editor.budget.incomePence - editor.budget.savingsPence + leftOver + editor.fromSavingsPence - editor.toSavingsPence;
    expect(spendingMoney).toBe(421006);
    // Budget's own Left to spend agrees: the £50 came off this budget once.
    expect(summary.leftToSpendPence).toBe(spendingMoney);
  });
});

describe("loadBudgetEditor: money moved to savings in the last budget (D8s, opened on the new budget's first day)", () => {
  it("lists the last budget's to_fund by fund, and a fund deleted since has no name", async () => {
    const u = await signIn();
    const oct = await insertPeriod(u, "2026-10-01", "2026-10-31", {}, { income: 428623, savings: 40000 });
    await insertPeriod(u, "2026-11-01", "2026-11-30", {}, { income: 428623, savings: 40000 });
    const db = u.client as unknown as Db;
    const emergency = await createFund(db, { name: "Emergency savings", targetPence: null, targetDate: null });
    const gone = await createFund(db, { name: "Old pot", targetPence: null, targetDate: null });
    const moves = await u.client.from("carry_adjustments").insert([
      { period_id: oct, fund_id: emergency, amount_pence: -5000, reason: "to_fund" },
      { period_id: oct, fund_id: gone, amount_pence: -1000, reason: "to_fund" },
    ]);
    if (moves.error) throw moves.error;
    const del = await admin.from("funds").delete().eq("id", gone);
    if (del.error) throw del.error;

    const editor = (await loadBudgetEditor(db, TODAY))!;
    expect(editor.toSavings).toEqual([]);
    expect(editor.lastToSavings).toEqual([
      { name: "Emergency savings", amountPence: 5000 },
      { name: null, amountPence: 1000 },
    ]);
  });
});

describe("saveBudget, from this period", () => {
  it("changes the current period's income, savings and allocations, but never a past period", async () => {
    const { u, rent, food, fun, oct, nov } = await seeded();
    await saveBudget(u.client, TODAY, edit({ rent, food, fun }));

    const [p1, p2] = await periods(u);
    expect(p1).toMatchObject({ id: oct, income_pence: 300000, savings_pence: 50000 });
    expect(p2).toMatchObject({ id: nov, income_pence: 320000, savings_pence: 60000 });
    expect(await allocationsOf(oct)).toEqual({ [rent]: 150000, [food]: 40000, [fun]: 20000 });
    expect(await allocationsOf(nov)).toEqual({ [rent]: 155000, [food]: 45000, [fun]: 20000 });
    expect(await periods(u)).toHaveLength(2);
  });

  it("also changes a next period that already exists", async () => {
    const { u, rent, food, fun, nov } = await seeded();
    const dec = await insertPeriod(u, "2026-12-01", "2026-12-31", { [rent]: 1, [food]: 1 });
    await saveBudget(u.client, TODAY, edit({ rent, food, fun }));

    expect(await allocationsOf(nov)).toEqual({ [rent]: 155000, [food]: 45000, [fun]: 20000 });
    expect(await allocationsOf(dec)).toEqual({ [rent]: 155000, [food]: 45000, [fun]: 20000 });
    expect((await periods(u))[2]).toMatchObject({ id: dec, income_pence: 320000, savings_pence: 60000 });
  });

  it("adds a new category, renames one, and removes one from the budget", async () => {
    const { u, rent, food, fun, oct, nov } = await seeded();
    await saveBudget(
      u.client,
      TODAY,
      edit(
        { rent, food, fun },
        {
          categories: [
            { id: rent, name: "Rent", kind: "need", amountPence: 150000 },
            { id: food, name: "Food shop", kind: "want", amountPence: 0 },
            { id: fun, name: "Eating out", kind: "want", amountPence: 20000, removed: true },
            { name: "  Gym  ", kind: "want", amountPence: 3000 },
          ],
        },
      ),
    );

    const cats = await categoriesOf(u);
    const gym = cats.find((c) => c.name === "Gym")!;
    expect(cats).toEqual([
      { id: fun, name: "Eating out", kind: "want" },
      { id: food, name: "Food shop", kind: "need" },
      { id: gym.id, name: "Gym", kind: "want" },
      { id: rent, name: "Rent", kind: "need" },
    ]);
    expect(await allocationsOf(nov)).toEqual({ [rent]: 150000, [food]: 0, [gym.id]: 3000 });
    expect(await allocationsOf(oct)).toEqual({ [rent]: 150000, [food]: 40000, [fun]: 20000 });
  });

  it("never changes an existing category's kind", async () => {
    const { u, rent, food, fun } = await seeded();
    await saveBudget(
      u.client,
      TODAY,
      edit({ rent, food, fun }, {
        categories: [
          { id: rent, name: "Rent", kind: "want", amountPence: 150000 },
          { id: food, name: "Groceries", kind: "need", amountPence: 40000 },
        ],
      }),
    );
    expect((await categoriesOf(u)).find((c) => c.id === rent)?.kind).toBe("need");
  });

  it("adding a category with the name of one outside the budget brings that category back", async () => {
    const { u, rent, food, fun, nov } = await seeded();
    const gifts = await insertCategory(u, "Gifts", "need");
    await saveBudget(
      u.client,
      TODAY,
      edit({ rent, food, fun }, {
        categories: [
          { id: rent, name: "Rent", kind: "need", amountPence: 150000 },
          { name: "gifts", kind: "want", amountPence: 2500 },
        ],
      }),
    );
    expect(await allocationsOf(nov)).toEqual({ [rent]: 150000, [gifts]: 2500 });
    // Brought back under the name typed, keeping its own kind.
    expect((await categoriesOf(u)).find((c) => c.id === gifts)).toEqual({ id: gifts, name: "gifts", kind: "need" });
  });

  it("refuses renaming to the name of another category, ignoring case, and changes nothing", async () => {
    const { u, rent, food, fun, nov } = await seeded();
    await insertCategory(u, "Gifts", "want");
    await expect(
      saveBudget(
        u.client,
        TODAY,
        edit({ rent, food, fun }, {
          categories: [
            { id: rent, name: "GIFTS", kind: "need", amountPence: 1 },
            { id: food, name: "Groceries", kind: "need", amountPence: 1 },
          ],
        }),
      ),
    ).rejects.toBeInstanceOf(NameTakenError);
    expect(await allocationsOf(nov)).toEqual({ [rent]: 150000, [food]: 40000, [fun]: 20000 });
    expect((await periods(u))[1].income_pence).toBe(300000);
  });

  it("opens a waiting savings prompt when savings start, and drops a waiting one when they stop", async () => {
    const u = await signIn();
    const rent = await insertCategory(u, "Rent", "need");
    const nov = await insertPeriod(u, "2026-11-01", "2026-11-30", { [rent]: 1000 }, { savings: 0 });
    const input = { incomePence: 300000, scope: "this" as const, categories: [{ id: rent, name: "Rent", kind: "need" as const, amountPence: 1000 }] };

    await saveBudget(u.client, TODAY, { ...input, savingsPence: 20000 });
    expect(await promptsOf(u)).toEqual([{ period_id: nov, status: "waiting" }]);

    await saveBudget(u.client, TODAY, { ...input, savingsPence: 0 });
    expect(await promptsOf(u)).toEqual([]);
  });
});

describe("saveBudget, from next period", () => {
  it("leaves the current period unchanged and creates the next period with the new figures", async () => {
    const { u, rent, food, fun, nov } = await seeded();
    await saveBudget(u.client, TODAY, edit({ rent, food, fun }, { scope: "next" }));

    const all = await periods(u);
    expect(all).toHaveLength(3);
    expect(all[1]).toMatchObject({ id: nov, income_pence: 300000, savings_pence: 50000 });
    expect(await allocationsOf(nov)).toEqual({ [rent]: 150000, [food]: 40000, [fun]: 20000 });
    expect(all[2]).toMatchObject({
      start_date: "2026-12-01",
      end_date: "2026-12-31",
      income_pence: 320000,
      savings_pence: 60000,
    });
    expect(await allocationsOf(all[2].id)).toEqual({ [rent]: 155000, [food]: 45000, [fun]: 20000 });
    expect(await promptsOf(u)).toEqual([{ period_id: all[2].id, status: "waiting" }]);
  });

  it("uses the start day for the next period's end", async () => {
    const u = await signIn(25);
    const rent = await insertCategory(u, "Rent", "need");
    await insertPeriod(u, "2026-10-25", "2026-11-24", { [rent]: 1000 });
    await saveBudget(u.client, TODAY, {
      incomePence: 300000,
      savingsPence: 0,
      scope: "next",
      categories: [{ id: rent, name: "Rent", kind: "need", amountPence: 2000 }],
    });
    expect((await periods(u))[1]).toMatchObject({ start_date: "2026-11-25", end_date: "2026-12-24" });
  });

  it("a next budget over 31 days long, as moved paydays make it: paid on the 28th, 24 Dec to Wed 27 Jan", async () => {
    // 'before': Sat 28 Nov moved to Fri 27 Nov; Mon 28 Dec (Boxing Day's substitute, after Christmas
    // on the Friday) moves to Thu 24 Dec; Thu 28 Jan 2027 doesn't move. 24 Dec to 27 Jan is 35 days.
    const u = await signIn(28);
    const moved = await u.client.from("profiles").update({ nonworking_rule: "before" }).eq("user_id", u.id);
    if (moved.error) throw moved.error;
    const rent = await insertCategory(u, "Rent", "need");
    await insertPeriod(u, "2026-11-27", "2026-12-23", { [rent]: 1000 });
    await saveBudget(u.client, "2026-12-10", {
      incomePence: 300000,
      savingsPence: 0,
      scope: "next",
      categories: [{ id: rent, name: "Rent", kind: "need", amountPence: 2000 }],
    });
    expect((await periods(u))[1]).toMatchObject({ start_date: "2026-12-24", end_date: "2027-01-27" });
  });

  it("a next budget as long as a late month makes it: paid on the 1st, January on the 15th, 1 Dec to 14 Jan", async () => {
    // 45 days, over 0034's first cap of 42.
    const u = await signIn(1);
    const late = await u.client.from("payday_overrides").insert({ month: 1, day: 15 });
    if (late.error) throw late.error;
    const rent = await insertCategory(u, "Rent", "need");
    await insertPeriod(u, "2026-11-01", "2026-11-30", { [rent]: 1000 });
    await saveBudget(u.client, TODAY, {
      incomePence: 300000,
      savingsPence: 0,
      scope: "next",
      categories: [{ id: rent, name: "Rent", kind: "need", amountPence: 2000 }],
    });
    expect((await periods(u))[1]).toMatchObject({ start_date: "2026-12-01", end_date: "2027-01-14" });
  });

  it("after a later payday set once this budget was stored, the next runs to the payday after: paid on the 1st, January on the 5th, 1 Jan to 31 Jan", async () => {
    // Task 7 (deferred from Task 0b): 1–4 Jan alone would be a budget with no pay of its own. The
    // stored December budget took 1 Dec's pay, so 1 Jan joins January's budget (budgetPeriodContaining).
    const u = await signIn(1);
    const rent = await insertCategory(u, "Rent", "need");
    await insertPeriod(u, "2026-12-01", "2026-12-31", { [rent]: 1000 });
    const late = await u.client.from("payday_overrides").insert({ month: 1, day: 5 });
    if (late.error) throw late.error;
    await saveBudget(u.client, "2026-12-21", {
      incomePence: 300000,
      savingsPence: 0,
      scope: "next",
      categories: [{ id: rent, name: "Rent", kind: "need", amountPence: 2000 }],
    });
    expect((await periods(u))[1]).toMatchObject({ start_date: "2027-01-01", end_date: "2027-01-31" });
  });

  it("R120's first budget, 30 Dec – Thu 21 Jan, then 'after': the next runs 22 Jan – 23 Feb, not a 22–24 Jan sliver", async () => {
    // Task 7 fix round 1 (the reviewer's case): paid on the 24th in England and Wales. A first budget
    // starts today, between paydays; it took 24 Dec's pay, so the days to Mon 25 Jan join the next.
    const u = await signIn(24);
    const set = await u.client.from("profiles").update({ nonworking_rule: "after", currency: "GBP", holiday_region: "england-and-wales" }).eq("user_id", u.id);
    if (set.error) throw set.error;
    const rent = await insertCategory(u, "Rent", "need");
    await insertPeriod(u, "2026-12-30", "2027-01-21", { [rent]: 1000 });
    await saveBudget(u.client, "2027-01-10", {
      incomePence: 300000,
      savingsPence: 0,
      scope: "next",
      categories: [{ id: rent, name: "Rent", kind: "need", amountPence: 2000 }],
    });
    expect((await periods(u))[1]).toMatchObject({ start_date: "2027-01-22", end_date: "2027-02-23" });
  });

  it("still refuses a next budget that runs past a payday it didn't take: paid on the 1st, 1 Dec – 31 Dec stored, not to 28 Feb", async () => {
    const u = await signIn(1);
    const rent = await insertCategory(u, "Rent", "need");
    const dec = await insertPeriod(u, "2026-12-01", "2026-12-31", { [rent]: 1000 });
    const { error } = await u.client.rpc("save_budget", {
      p_period_id: dec,
      p_next_end: "2027-02-28",
      p_scope: "next",
      p_income_pence: 300000,
      p_savings_pence: 0,
      p_categories: [{ id: rent, name: "Rent", kind: "need", amount_pence: 2000 }],
    } as never);
    expect(error?.message).toMatch(/not the end of the next period/);
  });

  it("updates a next period that already exists, and only that one", async () => {
    const { u, rent, food, fun, nov } = await seeded();
    const dec = await insertPeriod(u, "2026-12-01", "2026-12-31", { [rent]: 1 });
    await saveBudget(u.client, TODAY, edit({ rent, food, fun }, { scope: "next" }));

    expect(await periods(u)).toHaveLength(3);
    expect(await allocationsOf(nov)).toEqual({ [rent]: 150000, [food]: 40000, [fun]: 20000 });
    expect(await allocationsOf(dec)).toEqual({ [rent]: 155000, [food]: 45000, [fun]: 20000 });
  });
});

describe("a pre-created next period", () => {
  it("ensureCurrentPeriod on its first day returns it: no duplicate and no overlap", async () => {
    const { u, rent, food, fun } = await seeded();
    await saveBudget(u.client, TODAY, edit({ rent, food, fun }, { scope: "next" }));
    const dec = (await periods(u))[2];

    const got = await ensureCurrentPeriod(u.client, "2026-12-01");
    expect(got?.id).toBe(dec.id);
    expect(got?.income_pence).toBe(320000);
    expect(await periods(u)).toHaveLength(3);
  });

  it("renew_period refuses a period that would overlap a later one", async () => {
    const { u } = await seeded();
    await insertPeriod(u, "2026-12-10", "2027-01-09", {});
    const { error } = await u.client.rpc("renew_period", { p_start: "2026-12-01", p_end: "2026-12-31" });
    expect(error?.code).toBe("22023");
    expect(await periods(u)).toHaveLength(3);
  });
});

describe("renameCategory", () => {
  it("renames, trimming the name", async () => {
    const { u, food } = await seeded();
    await renameCategory(u.client, food, "  Food shop ");
    expect((await categoriesOf(u)).find((c) => c.id === food)?.name).toBe("Food shop");
  });

  it("allows changing only the case of its own name", async () => {
    const { u, food } = await seeded();
    await renameCategory(u.client, food, "groceries");
    expect((await categoriesOf(u)).find((c) => c.id === food)?.name).toBe("groceries");
  });

  it("refuses a name another category has, ignoring case", async () => {
    const { u, food } = await seeded();
    await expect(renameCategory(u.client, food, "rent")).rejects.toBeInstanceOf(NameTakenError);
    expect((await categoriesOf(u)).find((c) => c.id === food)?.name).toBe("Groceries");
  });

  it("refuses an empty or over-long name", async () => {
    const { u, food } = await seeded();
    await expect(renameCategory(u.client, food, "  ")).rejects.toThrow();
    await expect(renameCategory(u.client, food, "x".repeat(51))).rejects.toThrow();
  });
});

describe("deleteCategory", () => {
  it("deletes a category used only in the current budget, with its allocations", async () => {
    const { u, nov } = await seeded();
    const gym = await insertCategory(u, "Gym", "want");
    await u.client.from("allocations").insert({ period_id: nov, category_id: gym, amount_pence: 3000 });
    expect(await categoryUse(u.client, gym, "2026-11-01")).toBeNull();
    await deleteCategory(u.client, TODAY, gym);
    expect((await categoriesOf(u)).map((c) => c.id)).not.toContain(gym);
    expect(await allocationsOf(nov)).not.toHaveProperty(gym);
  });

  it("refuses a category with transactions, and deletes nothing", async () => {
    const { u, nov } = await seeded();
    const gym = await insertCategory(u, "Gym", "want");
    await u.client.from("allocations").insert({ period_id: nov, category_id: gym, amount_pence: 3000 });
    const t = await u.client
      .from("transactions")
      .insert({ name: "Gym", amount_pence: 100, date: "2026-11-03", category_id: gym });
    if (t.error) throw t.error;
    expect(await categoryUse(u.client, gym, "2026-11-01")).toBe("expenses");
    await expect(deleteCategory(u.client, TODAY, gym)).rejects.toBeInstanceOf(CategoryInUseError);
    expect((await categoriesOf(u)).map((c) => c.id)).toContain(gym);
    expect(await allocationsOf(nov)).toHaveProperty(gym);
  });

  it("refuses a category with a recurring payment", async () => {
    const { u } = await seeded();
    const gym = await insertCategory(u, "Gym", "want");
    const r = await u.client
      .from("recurring_rules")
      .insert({ name: "Gym", category_id: gym, frequency: "monthly", anchor_date: "2026-11-01" });
    if (r.error) throw r.error;
    expect(await categoryUse(u.client, gym, "2026-11-01")).toBe("recurring");
    await expect(deleteCategory(u.client, TODAY, gym)).rejects.toBeInstanceOf(CategoryInUseError);
  });

  it("refuses a category in a past budget, so the past budget keeps it", async () => {
    const { u, fun, oct } = await seeded();
    expect(await categoryUse(u.client, fun, "2026-11-01")).toBe("history");
    await expect(deleteCategory(u.client, TODAY, fun)).rejects.toBeInstanceOf(CategoryInUseError);
    expect((await allocationsOf(oct))[fun]).toBe(20000);
  });
});

describe("isolation", () => {
  it("another user can't edit, rename, delete or remove from this user's budget", async () => {
    const { u, rent, food, fun, nov } = await seeded();
    const other = await signIn();
    await insertPeriod(other, "2026-11-01", "2026-11-30", {});

    const direct = await other.client.rpc("save_budget", {
      p_period_id: nov,
      p_next_end: "2026-12-31",
      p_scope: "this",
      p_income_pence: 1,
      p_savings_pence: 0,
      p_categories: [{ id: rent, name: "Mine", kind: "need", amount_pence: 1 }],
    });
    expect(direct.error).not.toBeNull();
    await expect(
      saveBudget(other.client, TODAY, edit({ rent, food, fun })),
    ).rejects.toThrow();
    await expect(renameCategory(other.client, rent, "Mine")).rejects.toThrow();
    await expect(deleteCategory(other.client, TODAY, rent)).rejects.toThrow();
    await expect(removeCategoryFromBudget(other.client, TODAY, rent)).rejects.toThrow();

    expect(await allocationsOf(nov)).toEqual({ [rent]: 150000, [food]: 40000, [fun]: 20000 });
    expect((await categoriesOf(u)).map((c) => c.name)).toEqual(["Eating out", "Groceries", "Rent"]);
  });
});

describe("save_budget called directly", () => {
  const ok = (rent: string) => ({ id: rent, name: "Rent", kind: "need", amount_pence: 1000 });
  const cases: [string, string, (rent: string) => Record<string, unknown>][] = [
    ["categories not an array", "22023", () => ({ p_categories: { name: "Rent" } })],
    [
      "51 categories in the budget",
      "22023",
      () => ({ p_categories: Array.from({ length: 51 }, (_, i) => ({ name: `C${i}`, kind: "need", amount_pence: 1 })) }),
    ],
    ["a name over 50 characters", "22023", (rent) => ({ p_categories: [{ ...ok(rent), name: "x".repeat(51) }] })],
    ["a blank name", "22023", (rent) => ({ p_categories: [{ ...ok(rent), name: "   " }] })],
    ["a bad kind", "22023", (rent) => ({ p_categories: [{ ...ok(rent), kind: "luxury" }] })],
    ["a negative amount", "22023", (rent) => ({ p_categories: [{ ...ok(rent), amount_pence: -1 }] })],
    ["an amount over £10m", "22023", (rent) => ({ p_categories: [{ ...ok(rent), amount_pence: 1_000_000_001 }] })],
    ["income over £10m", "23514", () => ({ p_income_pence: 1_000_000_001 })],
    ["savings over income", "22023", () => ({ p_savings_pence: 300001 })],
    ["a bad scope", "22023", () => ({ p_scope: "past" })],
    ["an unknown category id", "P0002", () => ({ p_categories: [ok(crypto.randomUUID())] })],
    ["an unknown period", "P0002", () => ({ p_period_id: crypto.randomUUID() })],
    ["a next period ending before it starts", "22023", () => ({ p_scope: "next", p_next_end: "2026-11-30" })],
    // The next budget ends the day before the next payday its settings give (0034): 31 Dec, not 30 Dec.
    ["a next period not ending the day before a payday", "22023", () => ({ p_scope: "next", p_next_end: "2026-12-30" })],
    ["a next period running past a payday", "22023", () => ({ p_scope: "next", p_next_end: "2027-01-14" })],
  ];

  it.each(cases)("refuses %s (%s) and changes nothing", async (_, code, override) => {
    const { u, rent, food, fun, nov } = await seeded();
    const { error } = await u.client.rpc("save_budget", {
      p_period_id: nov,
      p_next_end: "2026-12-31",
      p_scope: "this",
      p_income_pence: 300000,
      p_savings_pence: 0,
      p_categories: [ok(rent)],
      ...override(rent),
    });
    expect(error?.code).toBe(code);
    expect(await periods(u)).toHaveLength(2);
    expect((await periods(u))[1].savings_pence).toBe(50000);
    expect(await allocationsOf(nov)).toEqual({ [rent]: 150000, [food]: 40000, [fun]: 20000 });
  });
});
