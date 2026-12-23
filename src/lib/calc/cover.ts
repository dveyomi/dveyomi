import type { CategoryFigure } from "./budget";

export type CoverPlan = {
  /** Budgeted categories over their amount, most over first: what cover_overspend fills. */
  over: { categoryId: string; overPence: number }[];
  /** Categories with money to spare, in the order D13 lists and fills them: wants, then needs, each largest first. */
  sources: { categoryId: string; leftPence: number; freePence: number }[];
};

/**
 * What D13 can cover and where it can take it from (review round 3).
 * - Spending in a category with no budget this period is not "over": cover_overspend counts only
 *   categories with an amount, so counting it would offer a move the database refuses.
 * - A category offers only money not held for its bills still due this budget (`bills`, recurring
 *   payments not yet added), and nothing at all when its payments go to a debt (`debtCategoryIds`):
 *   repayment money isn't spare even after this month's instalment.
 * - Not by name or need/want: the board offers Grocery, a need. Wants come first so the prefill
 *   reaches for discretionary money before essentials.
 * cover_overspend's own limit (no more than a category has left) stays the hard check.
 */
export function coverPlan(
  figures: CategoryFigure[],
  bills: { categoryId: string; pence: number }[],
  debtCategoryIds: ReadonlySet<string>,
): CoverPlan {
  const due = new Map<string, number>();
  for (const b of bills) due.set(b.categoryId, (due.get(b.categoryId) ?? 0) + b.pence);

  const over = figures
    .filter((f) => !f.noBudget && f.overPence > 0)
    .map((f) => ({ categoryId: f.categoryId, overPence: f.overPence }))
    .toSorted((a, b) => b.overPence - a.overPence);

  const rank = (kind: CategoryFigure["kind"]) => (kind === "want" ? 0 : 1);
  const sources = figures
    .filter((f) => !f.noBudget && !debtCategoryIds.has(f.categoryId))
    .map((f) => ({ f, freePence: f.leftPence - (due.get(f.categoryId) ?? 0) }))
    .filter(({ freePence }) => freePence > 0)
    .toSorted((a, b) => rank(a.f.kind) - rank(b.f.kind) || b.freePence - a.freePence)
    .map(({ f, freePence }) => ({ categoryId: f.categoryId, leftPence: f.leftPence, freePence }));

  return { over, sources };
}
