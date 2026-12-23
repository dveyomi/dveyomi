import type { IsoDate } from "@/lib/calc";
import { coverPlan, type CoverPlan } from "@/lib/calc/cover";
import { loadBudgetView, type BudgetView } from "./budget";
import { loadBillsDue } from "./recurring";
import { ensureCurrentPeriod } from "./ensurePeriod";
import { InsufficientFundsError, FundNotFoundError } from "./funds";
import { NoBudgetError } from "./budgetEdit";
import type { Db } from "./types";

/** One source of a cover: a category's money left this budget, or a savings fund. */
export type CoverPart = { categoryId: string; amountPence: number } | { fundId: string; amountPence: number };

/** A category gives more than it has left this budget (or it is over itself). */
export class CategoryShortError extends Error {
  constructor(readonly leftPence: number) {
    super("That category doesn't have that much left.");
    this.name = "CategoryShortError";
  }
}

/** The amounts add up to more than the categories are now over (something changed since the screen loaded). */
export class CoverChangedError extends Error {
  constructor() {
    super("The overspend changed. Reload and try again.");
    this.name = "CoverChangedError";
  }
}

/**
 * D13: moves money into this budget's overspent categories in one transaction (cover_overspend, 0023/0024).
 * A category source lowers its own amount; a fund source is withdrawn into this budget. The total
 * raises the over categories' amounts, most over first. Nothing changes if any part is refused.
 */
export async function coverOverspend(supabase: Db, today: IsoDate, parts: CoverPart[]): Promise<void> {
  const period = await ensureCurrentPeriod(supabase, today);
  if (!period) throw new NoBudgetError();
  const { error } = await supabase.rpc("cover_overspend", {
    p_period_id: period.id,
    p_today: today,
    p_parts: parts.map((p) => ("categoryId" in p ? { category_id: p.categoryId, amount_pence: p.amountPence } : { fund_id: p.fundId, amount_pence: p.amountPence })),
  });
  if (!error) return;
  const held = Number(/holds (-?\d+)/.exec(error.message)?.[1] ?? 0);
  if (error.code === "PT402") throw new InsufficientFundsError(Math.max(0, held));
  if (error.code === "PT423") throw new CategoryShortError(Math.max(0, Number(/has (-?\d+) left/.exec(error.message)?.[1] ?? 0)));
  if (error.code === "PT422") throw new CoverChangedError();
  if (error.code === "PT404") throw new FundNotFoundError();
  throw error;
}

/**
 * D13's figures: this budget's view and what it can cover and take from (coverPlan), with the bills
 * still due from today to the budget's end and the categories whose active recurring payments go to
 * a debt. A payment that has ended (its end date before today) no longer holds its category back.
 * Null until the user has a budget.
 */
export async function loadCoverPlan(supabase: Db, today: IsoDate, loaded?: BudgetView): Promise<{ view: BudgetView; plan: CoverPlan } | null> {
  const view = loaded ?? (await loadBudgetView(supabase, today));
  if (!view.summary) return null;
  const [bills, debtRules] = await Promise.all([
    loadBillsDue(supabase, today, view.period.end),
    supabase.from("recurring_rules").select("category_id").not("debt_id", "is", null).or(`end_date.is.null,end_date.gte.${today}`),
  ]);
  if (debtRules.error) throw debtRules.error;
  return { view, plan: coverPlan(view.summary.categories, bills, new Set(debtRules.data.map((r) => r.category_id))) };
}

/** What D13o moved, for D1m's toast and its Undo: the move's id and the parts by name. */
export type MovedToCategory = { moveId: string; categoryId: string; amountPence: number };

/** The move can't be undone exactly (already undone, or the budget changed since). */
export class MoveChangedError extends Error {
  constructor() {
    super("This budget changed since, so the move can't be undone.");
    this.name = "MoveChangedError";
  }
}

/**
 * D13o Move money into one category (from the category ⋯ menu, D2o): money left in other categories
 * of this budget, or in savings funds, goes into `categoryId` in one transaction
 * (move_money_to_category, 0035), over or not. Left to spend changes only by what comes from savings.
 * Returns what D1m's Undo needs. Nothing changes if any part is refused.
 */
export async function moveMoneyToCategory(supabase: Db, today: IsoDate, categoryId: string, parts: CoverPart[]): Promise<MovedToCategory> {
  const period = await ensureCurrentPeriod(supabase, today);
  if (!period) throw new NoBudgetError();
  const { data, error } = await supabase.rpc("move_money_to_category", {
    p_period_id: period.id,
    p_today: today,
    p_category_id: categoryId,
    p_parts: parts.map((p) => ("categoryId" in p ? { category_id: p.categoryId, amount_pence: p.amountPence } : { fund_id: p.fundId, amount_pence: p.amountPence })),
  });
  if (error) {
    const held = Number(/holds (-?\d+)/.exec(error.message)?.[1] ?? 0);
    if (error.code === "PT402") throw new InsufficientFundsError(Math.max(0, held));
    if (error.code === "PT423") throw new CategoryShortError(Math.max(0, Number(/has (-?\d+) left/.exec(error.message)?.[1] ?? 0)));
    if (error.code === "PT404") throw new FundNotFoundError();
    if (error.code === "P0002") throw new MoveChangedError();
    throw error;
  }
  return { moveId: data as string, categoryId, amountPence: parts.reduce((sum, p) => sum + p.amountPence, 0) };
}

/** D1m's Undo: every part of the move goes back exactly, once (undo_move_money_to_category). */
export async function undoMoveMoneyToCategory(supabase: Db, moved: MovedToCategory): Promise<void> {
  const { error } = await supabase.rpc("undo_move_money_to_category", { p_move_id: moved.moveId });
  if (error?.code === "PT409" || error?.code === "P0002" || error?.code === "22P02") throw new MoveChangedError();
  if (error) throw error;
}

/**
 * What Move money could take from now: other categories' spare money (as D13 offers it) and what
 * saving funds hold (`savedPence`, from the Saving view already loaded). Nothing means D10n:
 * "Nothing left to move", no button (R137).
 */
export async function loadCoverablePence(supabase: Db, today: IsoDate, view: BudgetView, savedPence: number): Promise<number> {
  const loaded = await loadCoverPlan(supabase, today, view);
  return (loaded?.plan.sources.reduce((sum, f) => sum + f.freePence, 0) ?? 0) + Math.max(0, savedPence);
}
