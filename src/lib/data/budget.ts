import {
  addDays,
  budgetPeriodContaining,
  summarise,
  sumPence,
  type Allocation,
  type BudgetSummary,
  type IsoDate,
  type Period,
  type Txn,
} from "@/lib/calc";
import { ensureCurrentPeriod } from "./ensurePeriod";
import { loadPayContext } from "./payday";
import { allRows } from "./paging";
import { loadBillsDue, type RuleRow } from "./recurring";
import type { CategoryRow, Db, PeriodRow } from "./types";

export type BudgetView = {
  period: Period;
  summary: BudgetSummary | null;
  categories: CategoryRow[];
  /**
   * The most recent ended budget's result while it waits for its review, counted in this budget
   * until decided ("Decide later" keeps the leftover in the new budget, D1b; only that one, R21).
   * Included in `summary`; 0 with none.
   */
  pendingLeftoverPence: number;
};

/** The ended budget waiting for its review, and its whole result (periodResult). */
export type PendingReview = { periodId: string; start: IsoDate; resultPence: number };

/** What loadBudgetHome has already asked for, so it isn't read twice. */
type Known = { row?: PeriodRow | null; pending?: Promise<PendingReview | null>; rules?: Promise<RuleRow[]> };

/**
 * Everything the Budget tab and category detail show, for the period
 * containing `today` (renewed first if due). Every figure comes from
 * `summarise`; this only maps rows to calc types. `summary` is null until the
 * user has a budget, and `period` is then the one their start day gives.
 */
export async function loadBudgetView(supabase: Db, today: IsoDate, known: Known = {}): Promise<BudgetView> {
  const [row, categoriesRes] = await Promise.all([
    known.row !== undefined ? known.row : ensureCurrentPeriod(supabase, today),
    supabase.from("categories").select("*").order("name"),
  ]);
  if (categoriesRes.error) throw categoriesRes.error;
  const categories = categoriesRes.data as CategoryRow[];

  if (!row) {
    return { period: budgetPeriodContaining(today, await loadPayContext(supabase)), summary: null, categories, pendingLeftoverPence: 0 };
  }

  const pending = (known.pending ?? loadPendingReview(supabase, today)).then((p) => p?.resultPence ?? 0);
  const [{ period, summary }, pendingLeftoverPence] = await Promise.all([summariseRow(supabase, row, categories, today, pending, known.rules), pending]);
  return { period, summary, categories, pendingLeftoverPence };
}

/**
 * The most recent ended period's result (periodResult) while it waits for its review: what Decide
 * later keeps in the budget. Only that one counts; older budgets never reviewed are closed as they
 * were (R21, `close_older_reviews`) and don't change today's figures. Null when it has been reviewed.
 */
export async function loadPendingReview(supabase: Db, today: IsoDate): Promise<PendingReview | null> {
  const { data, error } = await supabase
    .from("budget_periods")
    .select("id, start_date, end_date, income_pence, savings_pence, unassigned_carry_pence, reviewed_at")
    .lt("end_date", today)
    .order("end_date", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  if (!data || data.reviewed_at !== null) return null;
  return { periodId: data.id, start: data.start_date, resultPence: await periodResult(supabase, data) };
}

/**
 * A stored period's figures, from its row, allocations, in-period transactions and the bills still
 * due from `today` to its end (`summarise`). `categories` gives each allocation its kind.
 */
export async function summariseRow(
  supabase: Db,
  row: PeriodRow,
  categories: Pick<CategoryRow, "id" | "kind">[],
  today: IsoDate,
  /** Money counted in this period on top of its stored carry (loadPendingReview). */
  extraCarry: Promise<number> = Promise.resolve(0),
  rules?: Promise<RuleRow[]>,
): Promise<{ period: Period; summary: BudgetSummary }> {
  const period: Period = { start: row.start_date, end: row.end_date, nextStart: addDays(row.end_date, 1) };

  const billsFrom = today > period.start ? today : period.start;
  const [allocationsRes, txnRows, bills, extraCarryPence] = await Promise.all([
    // Ordered, so rewriting an allocation doesn't reorder the summary's categories.
    supabase.from("allocations").select("category_id, amount_pence").eq("period_id", row.id).order("category_id"),
    allRows((count) =>
      supabase
        .from("transactions")
        .select("id, amount_pence, date, category_id, fund_id", count)
        .gte("date", period.start)
        .lte("date", period.end)
        .order("id"),
    ),
    billsFrom <= period.end ? loadBillsDue(supabase, billsFrom, period.end, rules) : Promise.resolve([]),
    extraCarry,
  ]);
  if (allocationsRes.error) throw allocationsRes.error;

  const kindOf = new Map(categories.map((c) => [c.id, c.kind]));
  const allocations: Allocation[] = allocationsRes.data.map((a) => ({
    categoryId: a.category_id,
    kind: kindOf.get(a.category_id)!,
    amountPence: a.amount_pence,
  }));
  const txns: Txn[] = txnRows.map((t) => ({
    id: t.id,
    amountPence: t.amount_pence,
    date: t.date,
    categoryId: t.category_id,
    fundId: t.fund_id,
  }));

  const summary = summarise(
    {
      incomePence: row.income_pence,
      savingsPence: row.savings_pence,
      unassignedCarryPence: row.unassigned_carry_pence + extraCarryPence,
      allocations,
    },
    txns,
    period,
    today,
    bills,
  )!;
  return { period, summary };
}

export type PeriodSummary = { row: PeriodRow; period: Period; summary: BudgetSummary };

/**
 * Any stored period's figures, built the way loadBudgetView builds the
 * current one. `today` sets days left and pace: for an ended period pass its
 * end date. Throws when the period isn't the user's.
 */
export async function loadPeriodSummary(supabase: Db, periodId: string, today: IsoDate): Promise<PeriodSummary> {
  const [rowRes, categoriesRes] = await Promise.all([
    supabase.from("budget_periods").select("*").eq("id", periodId).single(),
    supabase.from("categories").select("id, kind"),
  ]);
  if (rowRes.error) throw rowRes.error;
  if (categoriesRes.error) throw categoriesRes.error;
  const categories = categoriesRes.data.map((c) => ({ id: c.id, kind: c.kind as CategoryRow["kind"] }));
  return { row: rowRes.data, ...(await summariseRow(supabase, rowRes.data, categories, today)) };
}

/**
 * An ended period's whole result, as `record_leftover` works it out: income − savings + carry − its
 * spending not paid from a fund. Signed: below zero is an overspend.
 */
async function periodResult(
  supabase: Db,
  row: Pick<PeriodRow, "start_date" | "end_date" | "income_pence" | "savings_pence" | "unassigned_carry_pence">,
): Promise<number> {
  const spent = await allRows((count) =>
    supabase
      .from("transactions")
      .select("id, amount_pence", count)
      .is("fund_id", null)
      .gte("date", row.start_date)
      .lte("date", row.end_date)
      .order("id"),
  );
  return row.income_pence - row.savings_pence + row.unassigned_carry_pence - sumPence(spent.map((t) => t.amount_pence));
}

/**
 * A budget that starts short (R112): the last budget's overspend, chosen to come off this one
 * (carry_adjustments reason 'overspend', a negative amount). `firstOpen` until the roll has played
 * (budget_periods.short_seen_at, R113). Null when it doesn't start short.
 */
export async function loadStartsShort(supabase: Db, periodStart: IsoDate): Promise<{ pence: number; firstOpen: boolean } | null> {
  const { data, error } = await supabase
    .from("budget_periods")
    .select("short_seen_at, carry_adjustments!carry_adjustments_period_id_user_id_fkey(amount_pence, reason)")
    .eq("start_date", periodStart)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const pence = -sumPence(data.carry_adjustments.filter((a) => a.reason === "overspend").map((a) => a.amount_pence));
  return pence > 0 ? { pence, firstOpen: data.short_seen_at === null } : null;
}
