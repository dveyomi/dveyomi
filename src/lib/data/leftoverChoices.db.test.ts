import { afterEach, describe, expect, it } from "vitest";
import { datesFrom, monthName } from "@/db/testDates";
import { createSignedInUser, deleteUser, queryAsPostgres, type TestUser } from "@/db/testClients";
import type { IsoDate } from "@/lib/calc";
import { carriedPence, leftOverFromLast } from "@/lib/calc/budget";
import { loadBudgetView } from "./budget";
import { loadBudgetEditor, saveBudget } from "./budgetEdit";
import { createCategory } from "./category";
import { balanceOf, createFund, FundShortError } from "./funds";
import {
  AlreadyReviewedError,
  LeftoverChangedError,
  loadReview,
  loadReviewOutcome,
  loadReviewStatus,
  recordLeftover,
  recordLeftoverSplit,
  SplitChoiceError,
  undoLeftover,
  UndoRefusedError,
} from "./review";
import { createTransaction } from "./transactions";
import type { Db } from "./types";

// The leftover standard (D9, D9d, D9c, D9r, D1b): Decide later keeps the leftover in the new budget,
// a split goes to the next budget and funds, and Undo puts every pound back where it was.

const at = datesFrom("2026-12-15");
const TODAY = at("2026-12-15");
const users: TestUser[] = [];
afterEach(async () => {
  await Promise.all(users.splice(0).map((u) => deleteUser(u)));
});

const db = (u: TestUser) => u.client as unknown as Db;

/**
 * November (ended, not reviewed): a £2,500 pool, £2,126.17 spent on Groceries, so £373.83 left over.
 * December (current): the same £2,500 pool, nothing spent.
 */
async function seed() {
  const u = await createSignedInUser("leftover");
  users.push(u);
  const set = await u.client.from("profiles").update({ budget_start_day: 1 }).eq("user_id", u.id);
  if (set.error) throw set.error;
  const groceries = await createCategory(db(u), { name: "Groceries", kind: "need" });
  const period = async (start: IsoDate, end: IsoDate) => {
    const { data, error } = await u.client
      .from("budget_periods")
      .insert({ start_date: start, end_date: end, income_pence: 300000, savings_pence: 50000 })
      .select("id")
      .single();
    if (error) throw error;
    const a = await u.client.from("allocations").insert({ period_id: data.id, category_id: groceries, amount_pence: 250000 });
    if (a.error) throw a.error;
    return data.id;
  };
  const november = await period(at("2026-11-01"), at("2026-11-30"));
  const december = await period(at("2026-12-01"), at("2026-12-31"));
  await createTransaction(db(u), { name: "Shop", amountPence: 212617, date: at("2026-11-10"), categoryId: groceries });
  const emergency = await createFund(db(u), { name: "Emergency savings", targetPence: null, targetDate: null });
  const japan = await createFund(db(u), { name: "Japan", targetPence: null, targetDate: null });
  return { u, groceries, november, december, emergency, japan };
}

async function leftToSpend(u: TestUser): Promise<number> {
  return (await loadBudgetView(db(u), TODAY)).summary!.leftToSpendPence;
}

async function carryOf(u: TestUser, id: string): Promise<number> {
  const { data, error } = await u.client.from("budget_periods").select("unassigned_carry_pence").eq("id", id).single();
  if (error) throw error;
  return data.unassigned_carry_pence;
}

async function reviewedAt(u: TestUser, id: string): Promise<string | null> {
  const { data, error } = await u.client.from("budget_periods").select("reviewed_at").eq("id", id).single();
  if (error) throw error;
  return data.reviewed_at;
}

describe("Decide later: the leftover stays in the new budget until it is decided (D1b)", () => {
  it("counts an ended period's leftover in the current left to spend before the review", async () => {
    const { u } = await seed();
    // £2,500 pool, nothing spent yet, plus November's £373.83 waiting for its review.
    expect(await leftToSpend(u)).toBe(250000 + 37383);
    const view = await loadBudgetView(db(u), TODAY);
    expect(view.pendingLeftoverPence).toBe(37383);
  });

  it("says how much is waiting on the banner", async () => {
    const { u, november } = await seed();
    expect((await loadReviewStatus(db(u), TODAY)).pending).toEqual({ periodId: november, monthLabel: monthName(at("2026-11-01")), resultPence: 37383 });
  });

  it("keeps the same left to spend once it is carried over, and drops it once it goes to a fund", async () => {
    const a = await seed();
    await recordLeftover(db(a.u), TODAY, a.november, { destination: "next_period" });
    expect(await leftToSpend(a.u)).toBe(250000 + 37383);
    expect((await loadBudgetView(db(a.u), TODAY)).pendingLeftoverPence).toBe(0);

    const b = await seed();
    await recordLeftover(db(b.u), TODAY, b.november, { destination: "fund", fundId: b.emergency });
    expect(await leftToSpend(b.u)).toBe(250000);
  });
});

describe("a leftover carried in, then every pound given a job (D9 → D8 → D1c)", () => {
  /** D8: give the groceries D8's whole spending money (income − savings + leftover + from savings). */
  async function giveEveryPoundAJob(u: TestUser, groceries: string): Promise<number> {
    const editor = (await loadBudgetEditor(db(u), TODAY))!;
    const summary = (await loadBudgetView(db(u), TODAY)).summary!;
    const spending =
      editor.budget.incomePence - editor.budget.savingsPence + leftOverFromLast(summary, editor.fromSavingsPence) + editor.fromSavingsPence;
    await saveBudget(db(u), TODAY, {
      incomePence: editor.budget.incomePence,
      savingsPence: editor.budget.savingsPence,
      scope: "this",
      categories: [{ id: groceries, name: "Groceries", kind: "need", amountPence: spending }],
    });
    return spending;
  }

  it("keeps the £373.83 in this budget, and D8 giving it a job leaves Budget On track, not over-allocated", async () => {
    const { u, groceries, november } = await seed();
    await recordLeftover(db(u), TODAY, november, { destination: "next_period" });
    expect(await giveEveryPoundAJob(u, groceries)).toBe(250000 + 37383);
    const summary = (await loadBudgetView(db(u), TODAY)).summary!;
    expect(carriedPence(summary)).toBe(37383);
    expect(summary.overAllocatedPence).toBe(0);
    expect(summary.unallocatedPence).toBe(0);
    expect(summary.status).toBe("on_track");
  });

  it("counts a leftover still waiting for its review (Decide later) the same way", async () => {
    const { u, groceries } = await seed();
    expect(await giveEveryPoundAJob(u, groceries)).toBe(250000 + 37383);
    const summary = (await loadBudgetView(db(u), TODAY)).summary!;
    expect(summary.overAllocatedPence).toBe(0);
    expect(summary.status).toBe("on_track");
  });
});

describe("recordLeftoverSplit (D9d)", () => {
  it("carries one part into the current budget and adds the others to their funds, then marks the period reviewed", async () => {
    const { u, november, december, emergency, japan } = await seed();
    await recordLeftoverSplit(db(u), TODAY, november, 37383, [
      { fundId: null, amountPence: 17383 },
      { fundId: emergency, amountPence: 15000 },
      { fundId: japan, amountPence: 5000 },
    ]);
    expect(await carryOf(u, december)).toBe(17383);
    expect(await balanceOf(db(u), emergency)).toBe(15000);
    expect(await balanceOf(db(u), japan)).toBe(5000);
    expect(await reviewedAt(u, november)).not.toBeNull();
    expect(await leftToSpend(u)).toBe(250000 + 17383);
    const moves = await u.client.from("leftover_movements").select("destination, fund_id, amount_pence").order("amount_pence");
    expect(moves.data).toEqual([
      { destination: "fund", fund_id: japan, amount_pence: 5000 },
      { destination: "fund", fund_id: emergency, amount_pence: 15000 },
      { destination: "next_period", fund_id: null, amount_pence: 17383 },
    ]);
  });

  it("refuses parts that don't add up to the leftover, or name a fund twice, recording nothing", async () => {
    const { u, november, december, emergency } = await seed();
    await expect(recordLeftoverSplit(db(u), TODAY, november, 37383, [{ fundId: emergency, amountPence: 100 }])).rejects.toThrow(SplitChoiceError);
    await expect(
      recordLeftoverSplit(db(u), TODAY, november, 37383, [
        { fundId: emergency, amountPence: 30000 },
        { fundId: emergency, amountPence: 7383 },
      ]),
    ).rejects.toThrow(SplitChoiceError);
    expect(await reviewedAt(u, november)).toBeNull();
    expect(await carryOf(u, december)).toBe(0);
  });

  it("refuses a leftover that changed since the page loaded (the server works it out)", async () => {
    const { u, november, groceries, emergency } = await seed();
    await createTransaction(db(u), { name: "Late", amountPence: 383, date: at("2026-11-20"), categoryId: groceries });
    await expect(recordLeftoverSplit(db(u), TODAY, november, 37383, [{ fundId: emergency, amountPence: 37383 }])).rejects.toThrow(
      LeftoverChangedError,
    );
  });

  it("refuses a second decision for a period already reviewed", async () => {
    const { u, november, emergency } = await seed();
    await recordLeftover(db(u), TODAY, november, { destination: "next_period" });
    await expect(recordLeftoverSplit(db(u), TODAY, november, 37383, [{ fundId: emergency, amountPence: 37383 }])).rejects.toThrow(
      AlreadyReviewedError,
    );
  });
});

describe("undoLeftover (D9c → D9): every pound goes back where it was", () => {
  it("after Carry over: takes the carry back off, and the review is waiting again", async () => {
    const { u, november, december } = await seed();
    const before = await leftToSpend(u);
    await recordLeftover(db(u), TODAY, november, { destination: "next_period" });
    await undoLeftover(db(u), TODAY, november);
    expect(await carryOf(u, december)).toBe(0);
    expect(await reviewedAt(u, november)).toBeNull();
    expect((await u.client.from("leftover_movements").select("id")).data).toEqual([]);
    expect(await leftToSpend(u)).toBe(before);
    expect((await loadReview(db(u), TODAY))!.periodId).toBe(november);
  });

  it("after a fund: removes the contribution, so the fund holds what it held before", async () => {
    const { u, november, emergency } = await seed();
    await recordLeftover(db(u), TODAY, november, { destination: "fund", fundId: emergency });
    expect(await balanceOf(db(u), emergency)).toBe(37383);
    await undoLeftover(db(u), TODAY, november);
    expect(await balanceOf(db(u), emergency)).toBe(0);
    expect((await u.client.from("fund_movements").select("id")).data).toEqual([]);
    expect(await reviewedAt(u, november)).toBeNull();
  });

  it("after a split: undoes every part", async () => {
    const { u, november, december, emergency, japan } = await seed();
    await recordLeftoverSplit(db(u), TODAY, november, 37383, [
      { fundId: null, amountPence: 17383 },
      { fundId: emergency, amountPence: 15000 },
      { fundId: japan, amountPence: 5000 },
    ]);
    await undoLeftover(db(u), TODAY, november);
    expect(await carryOf(u, december)).toBe(0);
    expect(await balanceOf(db(u), emergency)).toBe(0);
    expect(await balanceOf(db(u), japan)).toBe(0);
    expect(await reviewedAt(u, november)).toBeNull();
  });

  it("refuses when the fund has since been spent from, changing nothing", async () => {
    const { u, november, emergency, groceries } = await seed();
    await recordLeftover(db(u), TODAY, november, { destination: "fund", fundId: emergency });
    await createTransaction(db(u), { name: "Boiler", amountPence: 30000, date: TODAY, categoryId: groceries, fundId: emergency });
    await expect(undoLeftover(db(u), TODAY, november)).rejects.toThrow(FundShortError);
    expect(await reviewedAt(u, november)).not.toBeNull();
    expect(await balanceOf(db(u), emergency)).toBe(7383);
  });

  it("refuses a period that isn't reviewed, or another user's", async () => {
    const { u, november } = await seed();
    await expect(undoLeftover(db(u), TODAY, november)).rejects.toThrow(UndoRefusedError);
    const other = await seed();
    await recordLeftover(db(other.u), TODAY, other.november, { destination: "next_period" });
    await expect(undoLeftover(db(u), TODAY, other.november)).rejects.toThrow(UndoRefusedError);
    expect(await reviewedAt(other.u, other.november)).not.toBeNull();
  });

  it("refuses once a later change to the period was carried (it would count twice)", async () => {
    const { u, november, groceries } = await seed();
    await recordLeftover(db(u), TODAY, november, { destination: "next_period" });
    await createTransaction(db(u), { name: "Late", amountPence: 1000, date: at("2026-11-20"), categoryId: groceries });
    await expect(undoLeftover(db(u), TODAY, november)).rejects.toThrow(UndoRefusedError);
  });
});

describe("loadReviewOutcome (D9c, D9r): the last review and where its leftover went", () => {
  it("is null before any review", async () => {
    const { u } = await seed();
    expect(await loadReviewOutcome(db(u), TODAY)).toBeNull();
  });

  it("gives the period's spending, its leftover and each place the leftover went", async () => {
    const { u, november, emergency } = await seed();
    await recordLeftoverSplit(db(u), TODAY, november, 37383, [
      { fundId: null, amountPence: 17383 },
      { fundId: emergency, amountPence: 20000 },
    ]);
    const outcome = (await loadReviewOutcome(db(u), TODAY))!;
    expect(outcome.periodId).toBe(november);
    expect(outcome.period.start).toBe(at("2026-11-01"));
    expect(outcome.spentPence).toBe(212617);
    expect(outcome.totalPence).toBe(250000);
    expect(outcome.leftoverPence).toBe(37383);
    expect(outcome.moves).toEqual([
      { destination: "next_period", fundName: null, amountPence: 17383 },
      { destination: "fund", fundName: "Emergency savings", amountPence: 20000 },
    ]);
    expect(outcome.canUndo).toBe(true);
  });
});

describe("loadReview for the D9 screen", () => {
  it("gives what was spent of the spending money, how each category did, and saving funds before trip funds", async () => {
    const { u, groceries } = await seed();
    const trip = await u.client.from("funds").insert({ name: "Alps", kind: "trip" }).select("id").single();
    if (trip.error) throw trip.error;
    const review = (await loadReview(db(u), TODAY))!;
    expect(review.spentPence).toBe(212617);
    expect(review.poolPence).toBe(250000);
    expect(review.figures).toEqual([expect.objectContaining({ categoryId: groceries, allocatedPence: 250000, spentPence: 212617, leftPence: 37383 })]);
    expect(review.categories.map((c) => c.name)).toEqual(["Groceries"]);
    expect(review.funds.map((f) => [f.name, f.kind])).toEqual([
      ["Emergency savings", "saving"],
      ["Japan", "saving"],
      ["Alps", "trip"],
    ]);
  });

  it("the outcome carries the same category figures", async () => {
    const { u, november, groceries } = await seed();
    await recordLeftover(db(u), TODAY, november, { destination: "next_period" });
    const outcome = (await loadReviewOutcome(db(u), TODAY))!;
    expect(outcome.figures).toEqual([expect.objectContaining({ categoryId: groceries, leftPence: 37383 })]);
    expect(outcome.suggestions).toEqual([]);
  });
});

describe.each(["record_leftover_split", "undo_leftover"])("%s", (fn) => {
  it("runs as the caller (RLS applies) and only signed-in users may call it", () => {
    const rows = queryAsPostgres<{ anon: boolean; authenticated: boolean; public: boolean; definer: boolean; config: string[] }>(
      `select has_function_privilege('anon', p.oid, 'execute') as anon,
              has_function_privilege('authenticated', p.oid, 'execute') as authenticated,
              exists (select 1 from aclexplode(p.proacl) a where a.grantee = 0) as public,
              p.prosecdef as definer,
              p.proconfig as config
       from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'public' and p.proname = '${fn}'`,
    );
    expect(rows).toEqual([{ anon: false, authenticated: true, public: false, definer: false, config: ['search_path=""'] }]);
  });
});
