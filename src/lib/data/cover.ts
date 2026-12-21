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
export async function loadCoverPlan(supabase: Db, today: IsoDate): Promise<{ view: BudgetView; plan: CoverPlan } | null> {
  const view = await loadBudgetView(supabase, today);
  if (!view.summary) return null;
  const [bills, debtRules] = await Promise.all([
    loadBillsDue(supabase, today, view.period.end),
    supabase.from("recurring_rules").select("category_id").not("debt_id", "is", null).or(`end_date.is.null,end_date.gte.${today}`),
  ]);
  if (debtRules.error) throw debtRules.error;
  return { view, plan: coverPlan(view.summary.categories, bills, new Set(debtRules.data.map((r) => r.category_id))) };
}
