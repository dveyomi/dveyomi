import { knownCostsPence, tripDaysSoFar, tripPlan, type IsoDate, type TripPlan } from "@/lib/calc";
import type { Trip, TripCash, TripCostView, TripTxn } from "@/lib/data/trips";

/** Before the trip, on it, or once it has ended. */
type TripStage = "before" | "during" | "after";

/** What a cost comes to: what was paid once booked, else what was planned. */
export const costPrice = (c: TripCostView) => (c.booked && c.paidPence !== null ? c.paidPence : c.plannedPence);

/** The figures a trip's Summary is drawn from. */
export type TripSummaryView = {
  stage: TripStage;
  /** Null on a trip with no budget. */
  plan: TripPlan | null;
  over: boolean;
  /** The trip's own spending, the costs left out. */
  spentPence: number;
  daysSoFar: number;
  /** The days so far, at least one, to divide by. */
  tripDays: number;
  perDayPence: number;
  todayPence: number;
  /** The costs, booked or planned. */
  knownPence: number;
  /** What the plan gave spending money: the budget less the costs as planned (H4-4: £3,230 − £700 − £600). */
  plannedSpendingPence: number;
  cashHomePence: number;
  /** Paid before the trip (R139): only on a trip with no budget. */
  before: TripTxn[];
  beforePence: number;
};

const total = <T,>(rows: T[], pence: (row: T) => number) => rows.reduce((sum, r) => sum + pence(r), 0);

function stageOf(trip: Trip, today: IsoDate): TripStage {
  if (today < trip.startDate) return "before";
  return today > trip.endDate ? "after" : "during";
}

function isOver(plan: TripPlan | null, stage: TripStage): boolean {
  if (plan === null) return false;
  return (stage === "after" ? plan.leftoverPence : plan.leftPence) < 0;
}

export function tripSummaryView({
  trip,
  today,
  txns,
  costs,
  spentPence,
  cash,
  paidBefore,
}: {
  trip: Trip;
  today: IsoDate;
  txns: TripTxn[];
  costs: TripCostView[];
  spentPence: number;
  cash: TripCash[];
  paidBefore: TripTxn[];
}): TripSummaryView {
  const stage = stageOf(trip, today);
  const plan = tripPlan({ budgetPence: trip.budgetPence, costs, start: trip.startDate, end: trip.endDate }, spentPence, today);
  const daysSoFar = tripDaysSoFar({ start: trip.startDate, end: trip.endDate }, today);
  const tripDays = Math.max(1, daysSoFar);
  const before = plan === null ? paidBefore : [];
  return {
    stage,
    plan,
    over: isOver(plan, stage),
    spentPence,
    daysSoFar,
    tripDays,
    perDayPence: Math.round(spentPence / tripDays),
    todayPence: total(txns, (t) => (t.date === today ? t.amountPence : 0)),
    knownPence: knownCostsPence(costs),
    plannedSpendingPence: Math.max(0, (trip.budgetPence ?? 0) - total(costs, (c) => c.plannedPence)),
    cashHomePence: total(cash, (c) => c.leftHomePence),
    before,
    beforePence: total(before, (t) => t.amountPence),
  };
}
