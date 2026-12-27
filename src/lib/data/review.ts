import {
  addDays,
  categoriesOverTwiceInThree,
  freedInPeriod,
  freedLines,
  leftoverBreakdown,
  overBudgetPence,
  suggestedBudget,
  sumPence,
  type Frequency,
  type IsoDate,
  type FreedLine,
  type LeftoverSource,
  type CategoryFigure,
  type Period,
  type PlannedAllocation,
} from "@/lib/calc";
import { DEFAULT_I18N, type I18n } from "@/i18n/format";
import type { LeftoverChoice } from "@/lib/validation/review";
import { loadPendingReview, loadPeriodSummary, summariseRow, type PendingReview } from "./budget";
import { editTarget } from "./budgetEdit";
import { ensureCurrentPeriod } from "./ensurePeriod";
import { balanceOf, FundNameTakenError, FundNotFoundError, FundShortError } from "./funds";
import type { CategoryRow, Db, PeriodRow } from "./types";

export { dismissUnassignedNudge } from "./budgetEdit";
export type { LeftoverChoice } from "@/lib/validation/review";

/** A category that went over budget in the reviewed period. */
type Overspend = { categoryId: string; name: string; overPence: number };

/** A category over budget in two of the last three ended periods, with a budget to raise it to. */
export type RaiseSuggestion = {
  categoryId: string;
  name: string;
  kind: CategoryRow["kind"];
  /** Its allocation in the current period (0 when it has none). */
  currentPence: number;
  /** suggestedBudget of its spending in those periods. */
  suggestedPence: number;
};

/** The current period's figures, for showing what a raise does to the total (allocationTotals). */
type CurrentFigures = {
  incomePence: number;
  savingsPence: number;
  allocations: (PlannedAllocation & { categoryId: string })[];
};

export type Review = {
  periodId: string;
  period: Period;
  /** The month the period starts in, e.g. "October". */
  monthLabel: string;
  /** The leftover (one whole amount) and where it came from, in calc order. */
  breakdown: { totalPence: number; sources: LeftoverSource[] };
  /** The freed_by_pause source, one line per paused payment, largest first (R130: "Freed by paused payments · Gym"). */
  freedByPayment: FreedLine[];
  /** How far the whole period went over (overBudgetPence); 0 unless left to spend ended below zero. */
  overspendPence: number;
  overspent: Overspend[];
  suggestions: RaiseSuggestion[];
  current: CurrentFigures;
  /** Saving funds first (by name), then trip funds: the review's Suggested choice is the first saving fund. */
  funds: { id: string; name: string; kind: "saving" | "trip"; icon: string | null; colour: string | null }[];
  /** What was spent of the period's spending money ("You spent £3,512.40 of £3,886.23"). */
  spentPence: number;
  poolPence: number;
  /** How each category did: every category, and the period's figures of those with a budget. */
  categories: CategoryRow[];
  figures: CategoryFigure[];
  /** The budgets a raise changes: the current one, and the next when it is already planned. */
  raiseApplies: { currentLabel: string; nextLabel: string | null };
};

export type ReviewStatus = {
  /** The ended period waiting for review (the most recent one to have ended, R21), if any, and its whole result (signed: below zero is an overspend). */
  pending: { periodId: string; monthLabel: string; resultPence: number } | null;
  /** Leftovers carried into the current period, oldest period first. */
  carried: { fromLabel: string; amountPence: number }[];
  /** "Give every pound a job": the amount kept unassigned into this period, until dismissed or the budget is edited. */
  nudgePence: number | null;
  /** Later changes to this period's unassigned carry (carry_adjustments), netted per reviewed month and per fund; none that net to £0. */
  adjustments: CarryAdjustmentLine[];
};

/**
 * One line under the gauge: a reviewed month's late changes ("Adjustment for
 * October", the change to this period's money, so −£40.00 for £40 more
 * spent), or money moved in from a fund ("from Emergency fund", positive).
 */
type CarryAdjustmentLine = { kind: "late_change" | "from_fund" | "to_fund" | "overspend"; label: string; amountPence: number };

/** "from Emergency fund", or "from Rainy Day Fund" when the name already says fund. */
export function fromFundLabel(name: string | null, i18n: I18n = DEFAULT_I18N): string {
  return i18n.m.review.fromFund(name);
}

/** The period was reviewed already (a second record changes nothing). */
export class AlreadyReviewedError extends Error {
  constructor() {
    super("This budget has already been reviewed.");
    this.name = "AlreadyReviewedError";
  }
}

/** The period hasn't ended yet. */
export class PeriodNotEndedError extends Error {
  constructor() {
    super("This budget hasn't ended yet.");
    this.name = "PeriodNotEndedError";
  }
}

/** The period (or the current one to carry into) isn't the user's. */
export class ReviewNotFoundError extends Error {
  constructor() {
    super("That budget wasn't found. Reload the page and try again.");
    this.name = "ReviewNotFoundError";
  }
}

/** An overspend can only come from next month's spending money or an existing fund (or no choice was made). */
export class OverspendChoiceError extends Error {
  constructor() {
    super("Choose where the overspend comes from: next month's spending money or a savings fund.");
    this.name = "OverspendChoiceError";
  }
}

/** The leftover changed between working it out and recording it (an expense was added meanwhile). */
export class LeftoverChangedError extends Error {
  /** `overspendMonth`: the reviewed month's name when its result was an overspend; otherwise the leftover wording. */
  constructor(
    overspendMonth?: string,
    /** The reviewed period's start, when its result was an overspend (for the message in other languages). */
    readonly overspendStart?: IsoDate,
  ) {
    super(
      overspendMonth
        ? `Your ${overspendMonth} figures changed while you were reviewing. Check the new amount and try again.`
        : "Your leftover changed while you were reviewing. Reload to see the latest figure.",
    );
    this.name = "LeftoverChangedError";
  }
}

const monthOf = (start: IsoDate, i18n: I18n = DEFAULT_I18N) => i18n.fmt.month(start.slice(0, 7));

/**
 * What each paused or skipped recurring payment (not fund-paid) kept out of the period's spending,
 * worked out from the rules as they are now (freedInPeriod): no pause history is stored.
 */
async function freedByPauses(supabase: Db, period: Period): Promise<FreedLine[]> {
  const [rulesRes, paidRes] = await Promise.all([
    supabase
      .from("recurring_rules")
      .select("id, name, frequency, anchor_date, end_date, paused_until, skipped_dates, recurring_prices(effective_from, amount_pence)")
      .is("fund_id", null),
    supabase
      .from("transactions")
      .select("recurring_rule_id, date")
      .not("recurring_rule_id", "is", null)
      .gte("date", period.start)
      .lte("date", period.end),
  ]);
  if (rulesRes.error) throw rulesRes.error;
  if (paidRes.error) throw paidRes.error;
  const paid = Map.groupBy(paidRes.data, (t) => t.recurring_rule_id!);
  return rulesRes.data
      .filter((r) => r.recurring_prices.length > 0)
      .map((r) => ({
        ruleId: r.id,
        name: r.name,
        pence: freedInPeriod(
          {
            frequency: r.frequency as Frequency,
            anchorDate: r.anchor_date,
            endDate: r.end_date,
            pausedUntil: r.paused_until,
            skippedDates: r.skipped_dates,
          },
          r.recurring_prices.map((p) => ({ effectiveFrom: p.effective_from, amountPence: p.amount_pence })),
          period,
          (paid.get(r.id) ?? []).map((t) => t.date),
        ),
      }))
      .filter((f) => f.pence > 0);
}

/**
 * An ended period's figures and the raise suggestions up to it: categories over budget in two of the
 * last three ended periods, with suggestedBudget of their spending, left out once the current
 * allocation is already that much.
 */
async function reportUpTo(
  supabase: Db,
  ended: PeriodRow[],
  target: PeriodRow,
  categories: CategoryRow[],
  currentAllocations: { category_id: string; amount_pence: number }[],
) {
  const byId = new Map(categories.map((c) => [c.id, c]));
  const recent = ended.filter((p) => p.start_date <= target.start_date).slice(-3);
  const summaries = await Promise.all(recent.map((p) => summariseRow(supabase, p, categories, p.end_date)));
  const { period, summary } = summaries.at(-1)!;
  const budgeted = summaries.map((s) => s.summary.categories.filter((c) => !c.noBudget));
  const allocatedNow = new Map(currentAllocations.map((a) => [a.category_id, a.amount_pence]));
  const suggestions: RaiseSuggestion[] = categoriesOverTwiceInThree(budgeted).flatMap((id) => {
    const c = byId.get(id);
    if (!c) return [];
    const spends = budgeted.flatMap((figures) => figures.filter((f) => f.categoryId === id).map((f) => f.spentPence));
    const suggestedPence = suggestedBudget(spends);
    const currentPence = allocatedNow.get(id) ?? 0;
    return currentPence >= suggestedPence ? [] : [{ categoryId: id, name: c.name, kind: c.kind, currentPence, suggestedPence }];
  });
  return { period, summary, budgeted, suggestions };
}

/**
 * The period-end review: the most recent ended period (end before `today`) while
 * it is not yet reviewed, or null (R21: older budgets never reviewed are closed as
 * they were, not offered). Its leftover broken down
 * (leftoverBreakdown, with that period's carry and what its paused or skipped
 * recurring payments freed), its overspent categories, and raise suggestions
 * for categories over budget in two of the last three ended periods up to it
 * (categoriesOverTwiceInThree, suggestedBudget), left out once the current
 * allocation is already that much. Renews the current period first.
 */
export async function loadReview(supabase: Db, today: IsoDate, i18n: I18n = DEFAULT_I18N): Promise<Review | null> {
  const current = await ensureCurrentPeriod(supabase, today);
  if (!current) return null;

  const periodsRes = await supabase.from("budget_periods").select("*").lt("end_date", today).order("start_date");
  if (periodsRes.error) throw periodsRes.error;
  const ended = periodsRes.data;
  // Only the most recent ended period waits for a review (R21): older ones never reviewed are closed.
  const target = ended.at(-1);
  if (!target || target.reviewed_at !== null) return null;

  const [categoriesRes, allocationsRes, fundsRes, nextRes] = await Promise.all([
    supabase.from("categories").select("*").order("name"),
    supabase.from("allocations").select("category_id, amount_pence").eq("period_id", current.id),
    supabase.from("funds").select("id, name, kind, icon, colour").order("name"),
    supabase.from("budget_periods").select("start_date").eq("start_date", addDays(current.end_date, 1)).maybeSingle(),
  ]);
  for (const r of [categoriesRes, allocationsRes, fundsRes, nextRes]) if (r.error) throw r.error;
  const categories = categoriesRes.data!.map((c) => ({ ...c, kind: c.kind as CategoryRow["kind"] }));
  const byId = new Map(categories.map((c) => [c.id, c]));

  const { period, summary, budgeted, suggestions } = await reportUpTo(supabase, ended, target, categories, allocationsRes.data!);
  const freedPerPayment = await freedByPauses(supabase, period);
  const breakdown = leftoverBreakdown(summary, target.unassigned_carry_pence, sumPence(freedPerPayment.map((f) => f.pence)));
  const freedCounted = breakdown.sources.find((x) => x.kind === "freed_by_pause")?.amountPence ?? 0;
  const currentAllocations = allocationsRes.data!.flatMap((a) => {
    const c = byId.get(a.category_id);
    return c ? [{ categoryId: c.id, kind: c.kind, amountPence: a.amount_pence }] : [];
  });

  return {
    periodId: target.id,
    period,
    monthLabel: monthOf(target.start_date, i18n),
    breakdown,
    freedByPayment: freedLines(freedPerPayment, freedCounted),
    overspendPence: overBudgetPence(summary),
    overspent: budgeted
      .at(-1)!
      .filter((f) => f.overPence > 0)
      .map((f) => ({ categoryId: f.categoryId, name: byId.get(f.categoryId)?.name ?? "", overPence: f.overPence }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    suggestions,
    current: { incomePence: current.income_pence, savingsPence: current.savings_pence, allocations: currentAllocations },
    funds: fundsRes
      .data!.map((f) => ({ ...f, kind: f.kind === "trip" ? ("trip" as const) : ("saving" as const) }))
      .sort((a, b) => (a.kind === b.kind ? 0 : a.kind === "saving" ? -1 : 1)),
    spentPence: summary.spentPence,
    poolPence: summary.poolPence,
    categories,
    figures: budgeted.at(-1)!,
    raiseApplies: {
      currentLabel: monthOf(current.start_date, i18n),
      nextLabel: nextRes.data ? monthOf(nextRes.data.start_date, i18n) : null,
    },
  };
}

/**
 * What the Budget tab shows about reviews: the ended period waiting for one,
 * the leftovers carried into the current period (the latest period starting
 * by `today`), and the unassigned nudge while it stands.
 */
export async function loadReviewStatus(
  supabase: Db,
  today: IsoDate,
  i18n: I18n = DEFAULT_I18N,
  /** What loadBudgetHome has already asked for: the budget waiting for a review, and the current budget. */
  known: { waiting?: Promise<PendingReview | null>; currentId?: string } = {},
): Promise<ReviewStatus> {
  const waiting = (known.waiting ?? loadPendingReview(supabase, today)).then((w) => w && { periodId: w.periodId, monthLabel: monthOf(w.start, i18n), resultPence: w.resultPence });
  const current = known.currentId ? Promise.resolve(known.currentId) : currentPeriodId(supabase, today);
  const [pending, carriedIn] = await Promise.all([waiting, current.then((id) => (id ? loadCarried(supabase, id, i18n) : null))]);
  return { pending, ...(carriedIn ?? { carried: [], nudgePence: null, adjustments: [] }) };
}

async function currentPeriodId(supabase: Db, today: IsoDate): Promise<string | null> {
  const { data, error } = await supabase.from("budget_periods").select("id").lte("start_date", today).order("start_date", { ascending: false }).limit(1).maybeSingle();
  if (error) throw error;
  return data?.id ?? null;
}

/** What was carried into a budget: leftovers, the nudge about them, and later changes. */
async function loadCarried(supabase: Db, periodId: string, i18n: I18n): Promise<Omit<ReviewStatus, "pending">> {
  const [movesRes, adjustments] = await Promise.all([
    supabase
      .from("leftover_movements")
      .select("period_id, destination, amount_pence, nudge_dismissed_at")
      .eq("carried_to_period_id", periodId)
      .eq("kind", "leftover"),
    loadAdjustments(supabase, periodId, i18n),
  ]);
  if (movesRes.error) throw movesRes.error;
  const moves = movesRes.data;
  if (moves.length === 0) return { carried: [], nudgePence: null, adjustments };

  const fromRes = await supabase
    .from("budget_periods")
    .select("id, start_date")
    .in(
      "id",
      moves.map((m) => m.period_id),
    );
  if (fromRes.error) throw fromRes.error;
  const startOf = new Map(fromRes.data.map((p) => [p.id, p.start_date]));
  const carried = moves
    .toSorted((a, b) => (startOf.get(a.period_id)! < startOf.get(b.period_id)! ? -1 : 1))
    .map((m) => ({ fromLabel: monthOf(startOf.get(m.period_id)!, i18n), amountPence: m.amount_pence }));
  const nudging = moves.filter((m) => m.destination === "unassigned" && m.nudge_dismissed_at === null);
  return {
    carried,
    nudgePence: nudging.length > 0 ? sumPence(nudging.map((m) => m.amount_pence)) : null,
    adjustments,
  };
}

/**
 * The period's carry adjustments as lines: overspends and late changes per
 * reviewed month (oldest first), then money from each fund, then money to
 * each fund (both by name).
 */
async function loadAdjustments(supabase: Db, periodId: string, i18n: I18n): Promise<CarryAdjustmentLine[]> {
  const { data, error } = await supabase
    .from("carry_adjustments")
    .select("reason, amount_pence, source_period_id, fund_id, source:budget_periods!carry_adjustments_source_period_id_user_id_fkey(start_date), funds(name)")
    .eq("period_id", periodId)
    .order("created_at");
  if (error) throw error;
  const late = Map.groupBy(
    data.filter((a) => a.reason === "late_change" && a.source),
    (a) => a.source!.start_date,
  );
  const overspends = Map.groupBy(
    data.filter((a) => a.reason === "overspend" && a.source),
    (a) => a.source!.start_date,
  );
  const fromFunds = Map.groupBy(
    data.filter((a) => a.reason === "from_fund"),
    (a) => a.funds?.name ?? "",
  );
  const toFunds = Map.groupBy(
    data.filter((a) => a.reason === "to_fund"),
    (a) => a.funds?.name ?? "",
  );
  const lines: CarryAdjustmentLine[] = [
    ...[...overspends]
      .toSorted(([a], [b]) => (a < b ? -1 : 1))
      .map(([start, rows]) => ({
        kind: "overspend" as const,
        label: i18n.m.review.overspendLine(monthOf(start, i18n)),
        amountPence: sumPence(rows.map((r) => r.amount_pence)),
      })),
    ...[...late]
      .toSorted(([a], [b]) => (a < b ? -1 : 1))
      .map(([start, rows]) => ({
        kind: "late_change" as const,
        label: i18n.m.review.adjustmentFor(monthOf(start, i18n)),
        amountPence: sumPence(rows.map((r) => r.amount_pence)),
      })),
    ...[...fromFunds]
      .toSorted(([a], [b]) => a.localeCompare(b))
      .map(([name, rows]) => ({
        kind: "from_fund" as const,
        label: fromFundLabel(name || null, i18n),
        amountPence: sumPence(rows.map((r) => r.amount_pence)),
      })),
    ...[...toFunds]
      .toSorted(([a], [b]) => a.localeCompare(b))
      .map(([name, rows]) => ({
        kind: "to_fund" as const,
        label: i18n.m.review.toFund(name || null),
        amountPence: sumPence(rows.map((r) => r.amount_pence)),
      })),
  ];
  return lines.filter((l) => l.amountPence !== 0);
}

/**
 * Records the review of an ended period in one transaction (`record_leftover`).
 * Its whole result, worked out here from the stored figures (never taken from
 * the browser) and signed, settles in one place:
 * - a leftover goes to a fund contribution dated `today`, or the current
 *   period's unassigned carry ("next_period" or "unassigned");
 * - an overspend comes from the current period's spending money
 *   ("next_period": its carry goes down, shown as "October overspend") or an
 *   existing fund (a withdrawal dated `today`);
 * - with neither, `choice` is ignored and the period is only marked reviewed.
 * Throws AlreadyReviewedError, PeriodNotEndedError, ReviewNotFoundError,
 * LeftoverChangedError, FundNotFoundError, FundNameTakenError,
 * OverspendChoiceError or FundShortError, recording nothing.
 */
export async function recordLeftover(
  supabase: Db,
  today: IsoDate,
  periodId: string,
  choice: LeftoverChoice | null,
): Promise<void> {
  // A carry needs the current period to exist.
  await ensureCurrentPeriod(supabase, today);

  let stored;
  try {
    stored = await loadPeriodSummary(supabase, periodId, today);
  } catch (e) {
    if ((e as { code?: string }).code === "PGRST116") throw new ReviewNotFoundError();
    throw e;
  }
  // The period's whole result, signed: a leftover, or (below zero) an overspend.
  const resultPence = stored.summary.leftToSpendPence;
  if (resultPence > 0 && choice === null) throw new Error("recordLeftover: choose where the leftover goes");
  if (resultPence < 0 && (choice === null || choice.destination === "unassigned" || "newFundName" in choice)) {
    throw new OverspendChoiceError();
  }
  const to = resultPence !== 0 ? choice : null;

  const { error } = await supabase.rpc("record_leftover", {
    p_period_id: periodId,
    p_today: today,
    p_amount_pence: resultPence,
    ...(to ? { p_destination: to.destination } : {}),
    ...(to && "fundId" in to ? { p_fund_id: to.fundId } : {}),
    ...(to && "newFundName" in to ? { p_new_fund_name: to.newFundName } : {}),
  });
  if (error?.code === "PT402" && to && "fundId" in to) {
    const fund = await supabase.from("funds").select("name").eq("id", to.fundId).maybeSingle();
    throw new FundShortError(fund.data?.name ?? "This fund", (await balanceOf(supabase, to.fundId)) ?? 0);
  }
  if (!error) return;
  if (error.code === "PT409") throw new AlreadyReviewedError();
  if (error.code === "PT425") throw new PeriodNotEndedError();
  if (error.code === "P0002") throw new ReviewNotFoundError();
  if (error.code === "PT422") {
    throw new LeftoverChangedError(
      resultPence < 0 ? monthOf(stored.row.start_date) : undefined,
      resultPence < 0 ? stored.row.start_date : undefined,
    );
  }
  if (error.code === "PT404") throw new FundNotFoundError();
  if (error.code === "23505") {
    // A new fund's name taken; otherwise the one-per-period key: reviewed meanwhile (another tab).
    if (to && "newFundName" in to) throw new FundNameTakenError(to.newFundName);
    throw new AlreadyReviewedError();
  }
  throw error;
}

/**
 * Applies a raise suggestion in one transaction (`raise_allocation`): the
 * category's allocation becomes `amountPence` in the current period and, when
 * the next period is already planned, in that one too. Every other figure of
 * both stays as it is, so a pending "From next period" budget is kept. A
 * category outside the budget is added back. Throws NoBudgetError without a
 * budget, RaiseRefusedError for an amount out of range or a category that
 * isn't the user's.
 */
export async function raiseBudget(supabase: Db, today: IsoDate, categoryId: string, amountPence: number): Promise<void> {
  const { periodId, nextEnd } = await editTarget(supabase, today);
  const { error } = await supabase.rpc("raise_allocation", {
    p_period_id: periodId,
    p_next_end: nextEnd,
    p_category_id: categoryId,
    p_amount_pence: amountPence,
  });
  if (error?.code === "22023" || error?.code === "P0002" || error?.code === "23503") throw new RaiseRefusedError();
  if (error) throw error;
}

/** The raise couldn't be applied (the category is gone, or the amount is out of range). */
export class RaiseRefusedError extends Error {
  constructor() {
    super("That budget couldn't be raised. Reload the page and try again.");
    this.name = "RaiseRefusedError";
  }
}

/** A split that doesn't add up to the leftover, names a fund twice, or has no parts. */
export class SplitChoiceError extends Error {
  constructor() {
    super("The amounts must add up to what was left over, with each fund once.");
    this.name = "SplitChoiceError";
  }
}

/** The review can't be undone (not reviewed, not the user's, an overspend, or a later change already carried). */
export class UndoRefusedError extends Error {
  constructor() {
    super("This review can't be undone any more.");
    this.name = "UndoRefusedError";
  }
}

/** One part of a split leftover: the next budget (`fundId` null) or a fund. */
export type SplitPart = { fundId: string | null; amountPence: number };

/**
 * Splits an ended period's leftover across the next budget and funds in one transaction
 * (`record_leftover_split`, D9d). The total is worked out here from the stored figures; the parts must
 * add up to it, and it must still be the leftover the page showed. Throws SplitChoiceError, AlreadyReviewedError, PeriodNotEndedError, ReviewNotFoundError,
 * LeftoverChangedError or FundNotFoundError, recording nothing.
 */
export async function recordLeftoverSplit(
  supabase: Db,
  today: IsoDate,
  periodId: string,
  /** The leftover the page showed: when it differs from the stored figures now, LeftoverChangedError. */
  shownPence: number,
  parts: SplitPart[],
): Promise<void> {
  await ensureCurrentPeriod(supabase, today);
  let stored;
  try {
    stored = await loadPeriodSummary(supabase, periodId, today);
  } catch (e) {
    if ((e as { code?: string }).code === "PGRST116") throw new ReviewNotFoundError();
    throw e;
  }
  const resultPence = stored.summary.leftToSpendPence;
  const funds = parts.flatMap((p) => (p.fundId ? [p.fundId] : []));
  if (
    parts.length === 0 ||
    parts.some((p) => !Number.isInteger(p.amountPence) || p.amountPence < 1) ||
    new Set(funds).size !== funds.length ||
    parts.length - funds.length > 1
  ) {
    throw new SplitChoiceError();
  }
  if (shownPence !== resultPence) throw new LeftoverChangedError();
  if (sumPence(parts.map((p) => p.amountPence)) !== resultPence) throw new SplitChoiceError();
  const { error } = await supabase.rpc("record_leftover_split", {
    p_period_id: periodId,
    p_today: today,
    p_amount_pence: resultPence,
    p_parts: parts.map((p) => ({ fund_id: p.fundId, amount_pence: p.amountPence })),
  });
  if (!error) return;
  if (error.code === "PT409") throw new AlreadyReviewedError();
  if (error.code === "PT425") throw new PeriodNotEndedError();
  if (error.code === "P0002") throw new ReviewNotFoundError();
  if (error.code === "PT422") throw new LeftoverChangedError();
  if (error.code === "PT404") throw new FundNotFoundError();
  if (error.code === "22023") throw new SplitChoiceError();
  throw error;
}

/**
 * Undoes a period's review (`undo_leftover`, the toast's Undo on D9c): a carry is taken back off the
 * budget it went into, a fund contribution the review wrote is removed, and the period waits for its
 * review again, so its leftover counts in the current budget as before (Decide later). Throws
 * FundShortError when a fund has since been spent below what the review put in, and UndoRefusedError
 * otherwise, changing nothing.
 */
export async function undoLeftover(supabase: Db, today: IsoDate, periodId: string): Promise<void> {
  const { error } = await supabase.rpc("undo_leftover", { p_period_id: periodId, p_today: today });
  if (!error) return;
  if (error.code === "PT402") {
    const moves = await supabase.from("leftover_movements").select("fund_id, amount_pence, funds(name)").eq("period_id", periodId);
    for (const m of moves.data ?? []) {
      if (!m.fund_id) continue;
      const balance = (await balanceOf(supabase, m.fund_id)) ?? 0;
      if (balance < m.amount_pence) throw new FundShortError(m.funds?.name ?? "This fund", balance);
    }
    throw new UndoRefusedError();
  }
  if (error.code === "PT409" || error.code === "PT423" || error.code === "P0002") throw new UndoRefusedError();
  throw error;
}

/** Where a reviewed leftover went: the next budget (or kept unassigned, from before 15 Dec) or a fund. */
export type OutcomeMove = { destination: "next_period" | "unassigned" | "fund"; fundName: string | null; amountPence: number };

/** The last review (D9c, D9r): the period's spending, what was left and where it went. */
export type ReviewOutcome = {
  periodId: string;
  period: Period;
  spentPence: number;
  /** What there was to spend: spent + left over. */
  totalPence: number;
  /** Signed: below zero was an overspend. */
  leftoverPence: number;
  /** Next budget first, then funds by name. Empty with nothing left over. */
  moves: OutcomeMove[];
  /** Whether Undo can still put it back (a leftover review with no later change carried). */
  canUndo: boolean;
  /** How each category did, and the raise tips, as on the review (D9c, D9r). */
  categories: CategoryRow[];
  figures: CategoryFigure[];
  suggestions: RaiseSuggestion[];
};

/** The most recently ended period that has been reviewed, with where its leftover went; null when none has. */
export async function loadReviewOutcome(supabase: Db, today: IsoDate): Promise<ReviewOutcome | null> {
  const { data: row, error } = await supabase
    .from("budget_periods")
    .select("*")
    .lt("end_date", today)
    .not("reviewed_at", "is", null)
    // A budget closed without a review (R21) has no outcome to show.
    .eq("closed_unreviewed", false)
    .order("end_date", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  if (!row) return null;
  const current = await ensureCurrentPeriod(supabase, today);
  const [endedRes, categoriesRes, allocationsRes] = await Promise.all([
    supabase.from("budget_periods").select("*").lt("end_date", today).order("start_date"),
    supabase.from("categories").select("*").order("name"),
    current ? supabase.from("allocations").select("category_id, amount_pence").eq("period_id", current.id) : Promise.resolve({ data: [], error: null }),
  ]);
  for (const r of [endedRes, categoriesRes, allocationsRes]) if (r.error) throw r.error;
  const categories = categoriesRes.data!.map((c) => ({ ...c, kind: c.kind as CategoryRow["kind"] }));
  const report = await reportUpTo(supabase, endedRes.data!, row, categories, allocationsRes.data!);
  const [{ period, summary }, movesRes, lateRes] = await Promise.all([
    loadPeriodSummary(supabase, row.id, row.end_date),
    supabase.from("leftover_movements").select("kind, destination, amount_pence, fund_movement_id, funds(name)").eq("period_id", row.id),
    supabase.from("carry_adjustments").select("id").eq("source_period_id", row.id).eq("reason", "late_change").limit(1),
  ]);
  if (movesRes.error) throw movesRes.error;
  if (lateRes.error) throw lateRes.error;
  const order = { next_period: 0, unassigned: 1, fund: 2 } as const;
  const moves: OutcomeMove[] = movesRes.data
    .filter((m) => m.kind === "leftover")
    .map((m) => ({
      destination: m.destination as OutcomeMove["destination"],
      fundName: m.funds?.name ?? null,
      amountPence: m.amount_pence,
    }))
    .sort((a, b) => order[a.destination] - order[b.destination] || (a.fundName ?? "").localeCompare(b.fundName ?? ""));
  const canUndo =
    lateRes.data.length === 0 &&
    movesRes.data.every((m) => m.kind === "leftover" && (m.destination !== "fund" || m.fund_movement_id !== null));
  return {
    periodId: row.id,
    period,
    spentPence: summary.spentPence,
    totalPence: summary.spentPence + summary.leftToSpendPence,
    leftoverPence: summary.leftToSpendPence,
    moves,
    canUndo,
    categories,
    figures: report.budgeted.at(-1)!,
    suggestions: report.suggestions,
  };
}
