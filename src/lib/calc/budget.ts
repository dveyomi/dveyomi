import { daysBetween, type IsoDate } from "./dates";
import { divRound } from "./money";
import { daysLeft, type Period } from "./periods";
import { allocationTotals } from "./setup";

export type Txn = {
  id: string;
  amountPence: number;
  date: IsoDate;
  categoryId: string;
  fundId: string | null;
};
export type Allocation = { categoryId: string; kind: "need" | "want"; amountPence: number };
export type PeriodBudget = {
  incomePence: number;
  savingsPence: number;
  unassignedCarryPence: number;
  allocations: Allocation[];
};
export type CategoryFigure = {
  categoryId: string;
  kind: "need" | "want" | null;
  allocatedPence: number;
  spentPence: number;
  leftPence: number;
  overPence: number;
  noBudget: boolean;
};
/** A recurring payment due on one date, in a category (an upcoming DueItem is one). */
export type Bill = { categoryId: string; date: IsoDate; pence: number };
export type BudgetStatus = "on_track" | "spending_fast" | "tight" | "out_of_budget";
export type BudgetSummary = {
  poolPence: number;
  spentPence: number;
  leftToSpendPence: number;
  /** Essentials still to buy: each need category's larger of money left and bills still due (R4). */
  essentialsPence: number;
  /** What each need category holds back, largest first: the sheet's "Essentials still to buy" line. */
  essentials: { categoryId: string; pence: number }[];
  /** Bills still due in want (and no-budget) categories, from today to the end of the budget. */
  billsDuePence: number;
  billsDueCount: number;
  billsDueLastDate: IsoDate | null;
  /** Left to spend less essentials and want bills; signed, below zero when they are more than left to spend. */
  freeToSpendPence: number;
  unallocatedPence: number;
  overAllocatedPence: number;
  daysLeft: number;
  /** The daily figure (R4, option 3): free to spend ÷ days left, never below £0. */
  safeToSpendPerDayPence: number;
  categories: CategoryFigure[];
  status: BudgetStatus;
};

/** Wants may run this far ahead of the elapsed share of the period before "spending fast". */
const PACE_TOLERANCE = 0.1;

function figure(
  categoryId: string,
  kind: "need" | "want" | null,
  allocatedPence: number,
  spentPence: number,
): CategoryFigure {
  const leftPence = allocatedPence - spentPence;
  return {
    categoryId,
    kind,
    allocatedPence,
    spentPence,
    leftPence,
    overPence: Math.max(0, -leftPence),
    noBudget: kind === null,
  };
}

type HeldBackCategory = { kind: "need" | "want" | null; leftPence: number; billsDuePence: number };

/** What a need category holds back: the larger of its money left and its bills still due, so a bill in it is held once. */
function needHeld(c: HeldBackCategory): number {
  return Math.max(0, c.leftPence, c.billsDuePence);
}

/**
 * What the daily figure holds back (R4, decided 15 Dec, option 3): essentials still to buy, each
 * need category's larger of money left and bills still due, and the bills still due in every other
 * category. A category with no budget (`kind: null`) holds nothing back but its bills count.
 */
export function heldBack(categories: HeldBackCategory[]): { essentialsPence: number; wantBillsPence: number } {
  let essentialsPence = 0;
  let wantBillsPence = 0;
  for (const c of categories) {
    if (c.kind === "need") essentialsPence += needHeld(c);
    else wantBillsPence += c.billsDuePence;
  }
  return { essentialsPence, wantBillsPence };
}

/**
 * The daily figure: (left to spend − essentials − want bills) ÷ days left (today included), to the
 * penny. Below zero shows £0.00 a day with `belowZero` set, so the screen can say why.
 */
export function dailyAllowance(
  leftToSpendPence: number,
  essentialsPence: number,
  wantBillsPence: number,
  daysLeft: number,
): { perDayPence: number; freePence: number; belowZero: boolean } {
  const freePence = leftToSpendPence - essentialsPence - wantBillsPence;
  const belowZero = freePence < 0;
  return { perDayPence: belowZero ? 0 : divRound(freePence, daysLeft), freePence, belowZero };
}

/**
 * Budget figures for a period. `null` budget means "no budget yet": no figures are invented.
 * `bills` are the recurring payments still due (not yet added as expenses); only those from today
 * to the end of the period are held back.
 */
export function summarise(
  budget: PeriodBudget | null,
  txns: Txn[],
  period: Period,
  today: IsoDate,
  bills: readonly Bill[] = [],
): BudgetSummary | null {
  if (budget === null) return null;

  // Only in-period, non-fund-paid transactions count towards monthly spending.
  const spentByCategory = new Map<string, number>();
  let spentPence = 0;
  for (const t of txns) {
    if (t.fundId !== null || t.date < period.start || t.date > period.end) continue;
    spentPence += t.amountPence;
    spentByCategory.set(t.categoryId, (spentByCategory.get(t.categoryId) ?? 0) + t.amountPence);
  }

  const categories: CategoryFigure[] = budget.allocations.map((a) =>
    figure(a.categoryId, a.kind, a.amountPence, spentByCategory.get(a.categoryId) ?? 0),
  );
  const allocated = new Set(budget.allocations.map((a) => a.categoryId));
  for (const [categoryId, spent] of spentByCategory) {
    if (!allocated.has(categoryId)) categories.push(figure(categoryId, null, 0, spent));
  }

  const { poolPence, unallocatedPence, overAllocatedPence } = allocationTotals(
    budget.incomePence,
    budget.savingsPence,
    budget.allocations,
    budget.unassignedCarryPence,
  );
  // record_leftover (supabase/migrations/0012_overspend.sql, first in 0008) checks a review's
  // figure against this same formula in SQL (income − savings + carry − non-fund spending in the
  // period), signed since 0012: below zero is an overspend the review settles. Keep the two in step. The carry may be below zero: a late change to a reviewed period, or money
  // moved in from or out to a fund, adjusts it (carry_adjustments, supabase/migrations/0011_final.sql, 0021).
  const leftToSpendPence = poolPence + budget.unassignedCarryPence - spentPence;
  const days = daysLeft(period, today);

  const from = today > period.start ? today : period.start;
  const billsByCategory = new Map<string, number>();
  for (const bill of bills) {
    if (bill.date < from || bill.date > period.end) continue;
    billsByCategory.set(bill.categoryId, (billsByCategory.get(bill.categoryId) ?? 0) + bill.pence);
  }
  const kindOf = new Map(categories.map((c) => [c.categoryId, c.kind]));
  const held: (HeldBackCategory & { categoryId: string })[] = categories.map((c) => ({
    categoryId: c.categoryId,
    kind: c.kind,
    leftPence: c.leftPence,
    billsDuePence: billsByCategory.get(c.categoryId) ?? 0,
  }));
  // A bill in a category with no allocation and no spending yet holds back like any no-budget bill.
  for (const [categoryId, billsDuePence] of billsByCategory) {
    if (!kindOf.has(categoryId)) held.push({ categoryId, kind: null, leftPence: 0, billsDuePence });
  }
  const { essentialsPence, wantBillsPence } = heldBack(held);
  const essentials = held
    .filter((c) => c.kind === "need")
    .map((c) => ({ categoryId: c.categoryId, pence: needHeld(c) }))
    .sort((a, b) => b.pence - a.pence);
  const wantBills = bills.filter((b) => b.date >= from && b.date <= period.end && kindOf.get(b.categoryId) !== "need");
  const daily = dailyAllowance(leftToSpendPence, essentialsPence, wantBillsPence, days);

  // R12 (16 Dec): red means money actually spent past a limit. Out of Budget (red) only when more
  // than the budget is spent (left to spend below zero). Then Spending Fast when a budgeted category
  // is over its limit (its row is the red one). Then Tight (amber, a heads-up) when nothing is
  // overspent but essentials and bills still due come to more than is left. Then Spending Fast when
  // allocations exceed the spending money or Wants are ahead of pace. Unbudgeted spending alone
  // never triggers anything.
  const wants = categories.filter((c) => c.kind === "want");
  const wantsAllocated = wants.reduce((sum, c) => sum + c.allocatedPence, 0);
  const wantsSpent = wants.reduce((sum, c) => sum + c.spentPence, 0);
  // elapsedDays counts period.start through today inclusive.
  const periodDays = daysBetween(period.start, period.nextStart);
  const elapsedDays = periodDays - days + 1;
  const wantsAheadOfPace = wantsAllocated > 0 && wantsSpent / wantsAllocated > elapsedDays / periodDays + PACE_TOLERANCE;
  const categoryOverspent = categories.some((c) => !c.noBudget && c.overPence > 0);
  let status: BudgetStatus = "on_track";
  if (leftToSpendPence < 0) status = "out_of_budget";
  else if (categoryOverspent) status = "spending_fast";
  else if (daily.belowZero) status = "tight";
  else if (overAllocatedPence > 0 || wantsAheadOfPace) status = "spending_fast";

  return {
    poolPence,
    spentPence,
    leftToSpendPence,
    essentialsPence,
    essentials,
    billsDuePence: wantBillsPence,
    billsDueCount: wantBills.length,
    billsDueLastDate: wantBills.reduce<IsoDate | null>((last, b) => (last === null || b.date > last ? b.date : last), null),
    freeToSpendPence: daily.freePence,
    unallocatedPence,
    overAllocatedPence,
    daysLeft: days,
    safeToSpendPerDayPence: daily.perDayPence,
    categories,
    status,
  };
}

/**
 * How spending compares with spending evenly through the period. `elapsedShare` is the
 * share of the period's days that have passed, counting today; `underPacePence` is what
 * even spending would have used by now minus what has been spent (negative = ahead of pace).
 */
export function pace(summary: BudgetSummary, period: Period): { elapsedShare: number; underPacePence: number } {
  const periodDays = daysLeft(period, period.start);
  const elapsedShare = Math.min(1, Math.max(0, (periodDays - summary.daysLeft + 1) / periodDays));
  return { elapsedShare, underPacePence: Math.round(summary.poolPence * elapsedShare) - summary.spentPence };
}

/**
 * The carry in a budget's figures: left to spend less income − savings, with spending added back.
 * It is the period's whole carry, so money moved in from a fund this budget (D13, the Saving tab) is
 * in it too, and money moved out to one (a fund's Add money from spending money, 0021) is taken off
 * it; D8 shows each on its own row (BudgetEditor.fromSavingsPence, toSavingsPence).
 */
export function carriedPence(summary: BudgetSummary): number {
  return summary.leftToSpendPence + summary.spentPence - summary.poolPence;
}

/**
 * D8's "Left over · From your last budget": the carry less money moved in from savings this budget
 * (carry_adjustments 'from_fund', shown on its own as "From savings"), plus money moved out to
 * savings this budget (carry_adjustments 'to_fund', a positive number here, shown on its own as
 * "To savings − £50.00", D8s). Below zero, the last budget went over; moving money to savings never
 * makes it look so.
 */
export function leftOverFromLast(summary: BudgetSummary, fromSavingsPence: number, toSavingsPence = 0): number {
  return carriedPence(summary) - fromSavingsPence + toSavingsPence;
}

/**
 * D8s (R124): D8 opens on the new budget's first day, so money moved to savings in the last budget
 * already came off what it carried in. When that result was carried in (`leftoverPence` above zero),
 * Left over reads as it was before the move and each move shows as "To savings − £50.00", ahead of
 * this budget's own; the total is the same either way. With nothing carried in, the last budget's
 * moves aren't this one's to show.
 */
export function withLastToSavings<T extends { amountPence: number }>(leftoverPence: number, last: T[], own: T[]): { leftoverPence: number; toSavings: T[] } {
  if (leftoverPence <= 0 || last.length === 0) return { leftoverPence, toSavings: own };
  return { leftoverPence: leftoverPence + last.reduce((sum, t) => sum + t.amountPence, 0), toSavings: [...last, ...own] };
}
