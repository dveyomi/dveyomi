import { addDays, budgetPeriodContaining, type IsoDate } from "@/lib/calc";
import { loadPayContext } from "./payday";
import {
  checkCategoryName,
  isId,
  type BudgetEditInput,
  type BudgetFigures,
  type Kind,
} from "@/lib/validation/budgetEdit";
import { ensureCurrentPeriod } from "./ensurePeriod";
import type { Db, PeriodRow } from "./types";

export {
  validateBudgetEdit,
  type BudgetEditCategory,
  type BudgetEditInput,
  type BudgetEditScope,
  type BudgetFigures,
  type EditorCategory,
} from "@/lib/validation/budgetEdit";

export type BudgetEditor = {
  /** The period containing today. */
  current: PeriodRow;
  /** The period after it, when it has already been created (by a "From next period" save). */
  next: PeriodRow | null;
  /** The current period's figures, categories by name. */
  budget: BudgetFigures;
  /** The next period's own figures, when it exists. */
  nextBudget: BudgetFigures | null;
  /** Whether the next period's figures differ from the current period's. */
  nextDiffers: boolean;
  /** Categories with no allocation this period, by name (for ?category= and adding one back). */
  outside: { id: string; name: string; kind: Kind }[];
  /**
   * Money moved into this budget from savings (carry_adjustments 'from_fund': D13 covers and the
   * Saving tab's move to spending). It is in the period's carry but is not left over from the last
   * budget, so D8 shows it as its own "From savings" row.
   */
  fromSavingsPence: number;
  /**
   * Money moved out of this budget to savings mid-budget (carry_adjustments 'to_fund': a fund's Add
   * money "From this month's spending money", live's 0021), as a positive number. It came off the
   * period's carry but is not the last budget going over, so D8 shows it as "To savings" (D8s, R124).
   */
  toSavingsPence: number;
  /** The same money by fund, one D8 "To savings" row each, each a positive number; `name` is null for a fund deleted since. */
  toSavings: SavedTo[];
  /**
   * Money moved to savings in the last budget, the same way (D8s): D8 is opened on the new budget's
   * first day, so the "last budget" of the board is the one before the current period (R124).
   */
  lastToSavings: SavedTo[];
};

export type SavedTo = { name: string | null; amountPence: number };

/** to_fund adjustments by fund, positive, by name; a deleted fund last. */
function savedTo(rows: { amount_pence: number; fund_id: string | null; funds: { name: string } | null }[]): SavedTo[] {
  return [...Map.groupBy(rows, (r) => r.fund_id)]
    .map(([, group]) => ({ name: group[0].funds?.name ?? null, amountPence: -group.reduce((sum, r) => sum + r.amount_pence, 0) }))
    .filter((r) => r.amountPence !== 0)
    .toSorted((a, b) => (a.name === null ? 1 : b.name === null ? -1 : a.name.localeCompare(b.name)));
}

/** A category name is already used by another category (names are unique, ignoring case). */
export class NameTakenError extends Error {
  constructor(readonly takenName?: string) {
    const name = takenName;
    super(name ? `You already have a category called ${name}.` : "Another category already has that name.");
    this.name = "NameTakenError";
  }
}

/** The category has expenses or a recurring payment, so it can't be deleted (only removed from the budget). */
export class CategoryInUseError extends Error {
  constructor() {
    super("This category is in use, so it can't be deleted. Remove it from your budget instead.");
    this.name = "CategoryInUseError";
  }
}

/** "This month" tried to change savings that were already moved into funds (save_budget PT409). */
export class SavingsMovedError extends Error {
  constructor() {
    super("This month's savings are already moved, so change them from next month.");
    this.name = "SavingsMovedError";
  }
}

/** The user has no budget yet, so there is nothing to edit. */
export class NoBudgetError extends Error {
  constructor() {
    super("You don't have a budget yet.");
    this.name = "NoBudgetError";
  }
}

/** The period after `current`, if it has been created already. */
async function nextPeriodOf(supabase: Db, current: PeriodRow): Promise<PeriodRow | null> {
  const { data, error } = await supabase
    .from("budget_periods")
    .select("*")
    .eq("start_date", addDays(current.end_date, 1))
    .maybeSingle();
  if (error) throw error;
  return data;
}

/** A period's income, savings and allocations (with their categories), categories by name. */
async function figuresOf(supabase: Db, period: PeriodRow): Promise<BudgetFigures> {
  const { data, error } = await supabase
    .from("allocations")
    .select("amount_pence, categories(id, name, kind)")
    .eq("period_id", period.id);
  if (error) throw error;
  const categories = data
    .flatMap((a) => (a.categories ? [{ ...a.categories, amountPence: a.amount_pence }] : []))
    .map((c) => ({ id: c.id, name: c.name, kind: c.kind as Kind, amountPence: c.amountPence }))
    .sort((a, b) => a.name.localeCompare(b.name));
  return { incomePence: period.income_pence, savingsPence: period.savings_pence, categories };
}

function sameFigures(a: BudgetFigures, b: BudgetFigures): boolean {
  const key = (f: BudgetFigures) =>
    JSON.stringify([f.incomePence, f.savingsPence, [...f.categories].sort((x, y) => x.id.localeCompare(y.id)).map((c) => [c.id, c.amountPence])]);
  return key(a) === key(b);
}

/**
 * What the budget editor starts from: the period containing `today` (renewed
 * first if due) with its figures, the next period and its own figures if it
 * already exists, whether they differ, and the categories outside this
 * period's budget. Null with no budget.
 */
export async function loadBudgetEditor(supabase: Db, today: IsoDate): Promise<BudgetEditor | null> {
  const current = await ensureCurrentPeriod(supabase, today);
  if (!current) return null;
  const [next, budget, all, fundMoves, last, undone] = await Promise.all([
    nextPeriodOf(supabase, current),
    figuresOf(supabase, current),
    supabase.from("categories").select("id, name, kind").order("name"),
    supabase
      .from("carry_adjustments")
      .select("id, amount_pence, reason, fund_id, funds(name)")
      .eq("period_id", current.id)
      .in("reason", ["from_fund", "to_fund"]),
    supabase
      .from("budget_periods")
      .select("id, carry_adjustments!carry_adjustments_period_id_user_id_fkey(id, amount_pence, reason, fund_id, funds(name))")
      .eq("end_date", addDays(current.start_date, -1))
      .maybeSingle(),
    supabase.from("category_moves").select("parts, undo_adjustments").not("undone_at", "is", null),
  ]);
  if (all.error) throw all.error;
  if (fundMoves.error) throw fundMoves.error;
  if (last.error) throw last.error;
  if (undone.error) throw undone.error;
  // An undone Move money (D1m) leaves its 'from_fund' line and Undo's 'to_fund' line, which cancel: D8 shows neither.
  const cancelled = new Set(
    undone.data.flatMap((m) => [
      ...(m.parts as { adjustment_id?: string }[]).flatMap((p) => (p.adjustment_id ? [p.adjustment_id] : [])),
      ...(m.undo_adjustments as string[]),
    ]),
  );
  const moves = fundMoves.data.filter((r) => !cancelled.has(r.id));
  const toSavings = savedTo(moves.filter((r) => r.reason === "to_fund"));
  const lastToSavings = savedTo((last.data?.carry_adjustments ?? []).filter((r) => r.reason === "to_fund" && !cancelled.has(r.id)));
  const nextBudget = next ? await figuresOf(supabase, next) : null;
  const inBudget = new Set(budget.categories.map((c) => c.id));
  return {
    current,
    next,
    budget,
    nextBudget,
    nextDiffers: nextBudget !== null && !sameFigures(budget, nextBudget),
    outside: all.data.filter((c) => !inBudget.has(c.id)).map((c) => ({ id: c.id, name: c.name, kind: c.kind as Kind })),
    fromSavingsPence: moves.filter((r) => r.reason === "from_fund").reduce((sum, r) => sum + r.amount_pence, 0),
    toSavingsPence: toSavings.reduce((sum, r) => sum + r.amountPence, 0),
    toSavings,
    lastToSavings,
  };
}

/** The current period and the end of the one after it (from the pay settings), for the edit functions. */
export async function editTarget(supabase: Db, today: IsoDate): Promise<{ periodId: string; nextEnd: IsoDate }> {
  const current = await ensureCurrentPeriod(supabase, today);
  if (!current) throw new NoBudgetError();
  // The next budget is the stored one if there is one, else the pay settings' from the day after this ends.
  const nextStart = addDays(current.end_date, 1);
  return { periodId: current.id, nextEnd: budgetPeriodContaining(nextStart, await loadPayContext(supabase)).end };
}

/** The budget changed elsewhere (e.g. a category was deleted in another tab) since the editor loaded. */
export class BudgetChangedError extends Error {
  constructor() {
    super("This budget changed in another tab. Reload and try again.");
    this.name = "BudgetChangedError";
  }
}

const isUniqueViolation = (e: { code?: string } | null) => e?.code === "23505";

/**
 * Saves a validated budget edit in one transaction (`save_budget`): income,
 * savings and the allocations of the categories kept, for the periods the
 * scope covers. New categories are created (or one with the same name
 * outside the budget is brought back); renamed and re-kinded ones are
 * updated. Throws NameTakenError when a name belongs to another category,
 * and SavingsMovedError when "This month" changes savings already moved into
 * funds (scope "next" can). Afterwards the unassigned-leftover nudge is dismissed.
 */
export async function saveBudget(supabase: Db, today: IsoDate, input: BudgetEditInput): Promise<void> {
  const { periodId, nextEnd } = await editTarget(supabase, today);
  const { error } = await supabase.rpc("save_budget", {
    p_period_id: periodId,
    p_next_end: nextEnd,
    p_scope: input.scope,
    p_income_pence: input.incomePence,
    p_savings_pence: input.savingsPence,
    p_categories: input.categories.map((c) => ({
      id: c.id ?? null,
      name: c.name,
      kind: c.kind,
      amount_pence: c.amountPence,
      removed: c.removed ?? false,
    })),
  });
  if (isUniqueViolation(error)) throw new NameTakenError();
  if (error?.code === "P0002") throw new BudgetChangedError();
  if (error?.code === "PT409") throw new SavingsMovedError();
  if (error) throw error;
  // Editing the budget answers "Give every pound a job". The save is already committed, so a
  // failure here only leaves the nudge showing.
  try {
    await dismissUnassignedNudge(supabase);
  } catch (e) {
    console.error("dismissUnassignedNudge after saveBudget failed", e);
  }
}

/** Hides the "Give every pound a job" nudge that keeping a leftover unassigned shows on the Budget tab. */
export async function dismissUnassignedNudge(supabase: Db): Promise<void> {
  const { error } = await supabase
    .from("leftover_movements")
    .update({ nudge_dismissed_at: new Date().toISOString() })
    .eq("destination", "unassigned")
    .is("nudge_dismissed_at", null);
  if (error) throw error;
}

/** Renames a category (trimmed, 1–50 characters). Throws NameTakenError when another category has the name, ignoring case. */
export async function renameCategory(supabase: Db, categoryId: string, rawName: string): Promise<void> {
  const name = checkCategoryName(rawName);
  if (!name.ok) throw new Error(name.error);
  const { data, error } = await supabase.from("categories").update({ name: name.value }).eq("id", categoryId).select("id");
  if (isUniqueViolation(error)) throw new NameTakenError(name.value);
  if (error) throw error;
  if (data.length === 0) throw new Error("Category not found.");
}

/** A category's own settings, already checked: name trimmed (1–50), kind, icon and colour ("1"…"8") or null. */
export type CategoryInput = { name: string; kind: "need" | "want"; icon: string | null; colour: string | null };

/**
 * Creates a category (id null) or updates one, and returns its id. Throws
 * NameTakenError when another category has the name, ignoring case.
 */
export async function saveCategory(supabase: Db, categoryId: string | null, input: CategoryInput): Promise<string> {
  const query = categoryId
    ? supabase.from("categories").update(input).eq("id", categoryId).select("id")
    : supabase.from("categories").insert(input).select("id");
  const { data, error } = await query;
  if (isUniqueViolation(error)) throw new NameTakenError(input.name);
  if (error) throw error;
  if (!data || data.length === 0) throw new Error("Category not found.");
  return data[0].id;
}

/** Why a category can't be deleted: it has expenses, a recurring payment, or an allocation in a past budget. */
export type CategoryUse = "expenses" | "recurring" | "history";

/**
 * Why the category can't be deleted, or null when it can: any expense ever,
 * a recurring payment, or an allocation in a period starting before
 * `currentStart` (the current period's start). delete_category checks the same.
 */
export async function categoryUse(supabase: Db, categoryId: string, currentStart: IsoDate): Promise<CategoryUse | null> {
  const [txns, rules, past] = await Promise.all([
    supabase.from("transactions").select("id").eq("category_id", categoryId).limit(1),
    supabase.from("recurring_rules").select("id").eq("category_id", categoryId).limit(1),
    supabase
      .from("allocations")
      .select("id, budget_periods!inner(start_date)")
      .eq("category_id", categoryId)
      .lt("budget_periods.start_date", currentStart)
      .limit(1),
  ]);
  for (const r of [txns, rules, past]) if (r.error) throw r.error;
  if (txns.data!.length > 0) return "expenses";
  if (rules.data!.length > 0) return "recurring";
  if (past.data!.length > 0) return "history";
  return null;
}

/**
 * Deletes a category and its allocations (`delete_category`). Throws
 * CategoryInUseError, deleting nothing, when it is in use (see categoryUse):
 * remove it from the budget instead.
 */
export async function deleteCategory(supabase: Db, today: IsoDate, categoryId: string): Promise<void> {
  const { periodId } = await editTarget(supabase, today);
  const { error } = await supabase.rpc("delete_category", { p_category_id: categoryId, p_period_id: periodId });
  if (error?.code === "PT409") throw new CategoryInUseError();
  if (error) throw error;
}

/** What Remove from budget took away: enough for Undo to put it back exactly. */
export type RemovedFromBudget = { categoryId: string; allocations: { periodId: string; amountPence: number }[] };

/**
 * Remove from budget (R138): the category leaves the budget the user is in and every later one
 * (`remove_category_from_budget`). Its expenses and earlier budgets stay, so what it spent still
 * counts and Left to spend doesn't change; the daily figure goes up by what it held back. New
 * budgets don't copy it (renew_period). Returns what Undo needs. Throws BudgetChangedError when the
 * category isn't the user's, or was already removed (in another tab).
 */
export async function removeCategoryFromBudget(supabase: Db, today: IsoDate, categoryId: string): Promise<RemovedFromBudget> {
  if (!isId(categoryId)) throw new BudgetChangedError();
  const current = await ensureCurrentPeriod(supabase, today);
  if (!current) throw new NoBudgetError();
  const { data, error } = await supabase.rpc("remove_category_from_budget", { p_category_id: categoryId, p_period_id: current.id });
  if (error?.code === "P0002" || error?.code === "PT409") throw new BudgetChangedError();
  if (error) throw error;
  const rows = data as { period_id: string; amount_pence: number }[];
  return { categoryId, allocations: rows.map((r) => ({ periodId: r.period_id, amountPence: r.amount_pence })) };
}

/**
 * Undo of Remove from budget, in one step: every allocation it took goes back and the category is
 * in the budgets again. Throws BudgetChangedError when it can't be undone exactly (already undone,
 * added back since, or a budget it came from is gone); nothing changes then.
 */
export async function undoRemoveCategoryFromBudget(supabase: Db, removed: RemovedFromBudget): Promise<void> {
  if (!isId(removed.categoryId)) throw new BudgetChangedError();
  const { error } = await supabase.rpc("undo_remove_category_from_budget", {
    p_category_id: removed.categoryId,
    p_allocations: removed.allocations.map((a) => ({ period_id: a.periodId, amount_pence: a.amountPence })),
  });
  if (error?.code === "P0002" || error?.code === "PT409" || error?.code === "22023") throw new BudgetChangedError();
  if (error) throw error;
}

/**
 * What a category has spent in the budget containing `today`, not paid from a fund: what still counts
 * once it is removed from the budget (D1r's "Its £312.43 spent still counts").
 */
export async function spentThisBudget(supabase: Db, today: IsoDate, categoryId: string): Promise<number> {
  const current = await ensureCurrentPeriod(supabase, today);
  if (!current) return 0;
  const { data, error } = await supabase
    .from("transactions")
    .select("amount_pence")
    .eq("category_id", categoryId)
    .is("fund_id", null)
    .gte("date", current.start_date)
    .lte("date", current.end_date);
  if (error) throw error;
  return data.reduce((sum, t) => sum + t.amount_pence, 0);
}

/**
 * The categories with anything logged, as delete_category counts it: an expense ever, a recurring
 * payment, or an amount in a budget before the current one. Their ⋯ menu offers Remove from budget;
 * the others, Delete category (R138, D2o). Never both.
 */
export async function categoriesInUse(supabase: Db, currentStart: IsoDate): Promise<Set<string>> {
  const [all, rules, past] = await Promise.all([
    supabase.from("categories").select("id"),
    supabase.from("recurring_rules").select("category_id"),
    supabase.from("allocations").select("category_id, budget_periods!inner(start_date)").lt("budget_periods.start_date", currentStart),
  ]);
  for (const r of [all, rules, past]) if (r.error) throw r.error;
  const used = new Set([...rules.data!.map((r) => r.category_id), ...past.data!.map((a) => a.category_id)].filter((id): id is string => id !== null));
  // One small query each for the rest: has it any expense at all?
  const rest = all.data!.map((c) => c.id).filter((id) => !used.has(id));
  const spent = await Promise.all(
    rest.map(async (id) => {
      const { data, error } = await supabase.from("transactions").select("id").eq("category_id", id).limit(1);
      if (error) throw error;
      return data.length > 0 ? id : null;
    }),
  );
  for (const id of spent) if (id) used.add(id);
  return used;
}

/** R113: the budget containing `today` was opened with its starts-short roll; only the first time counts. */
export async function markShortSeen(supabase: Db, today: IsoDate): Promise<void> {
  const current = await ensureCurrentPeriod(supabase, today);
  if (!current) return;
  const { error } = await supabase.from("budget_periods").update({ short_seen_at: new Date().toISOString() }).eq("id", current.id).is("short_seen_at", null);
  if (error) throw error;
}
