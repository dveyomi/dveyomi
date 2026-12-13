import { daysBetween, type IsoDate } from "./dates";

/**
 * A planned trip's figures (spec 2026-12-13, step 5): a budget, all in, minus the known costs
 * (flights, a stay…) leaves the spending money, shared over the trip's days. Before the trip the
 * day figure is the plan; during it, what is left over the days left (today included); after it,
 * what was left over (or how far over it went).
 */

export type TripCost = { plannedPence: number; paidPence: number | null; booked: boolean };
export type TripStage = "before" | "during" | "after";

export type TripPlan = {
  stage: TripStage;
  days: number;
  /** Day N of the trip (during), else 0. */
  dayIndex: number;
  /** Days still to go, today included (the whole trip before it starts, 0 after). */
  daysLeft: number;
  knownPence: number;
  /** Budget − known costs, never below 0. */
  spendingPence: number;
  /** Budget − known costs − spent so far; below 0 when over. */
  leftPence: number;
  /** Spending money per day: planned before the trip, what is left per day left during it; never below 0. */
  perDayPence: number;
  /** After the trip: what is left (below 0 when over). */
  leftoverPence: number;
};

/** What the known costs come to: the price paid once booked, else the estimate. */
export function knownCostsPence(costs: TripCost[]): number {
  return costs.reduce((sum, c) => sum + (c.booked && c.paidPence !== null ? c.paidPence : c.plannedPence), 0);
}

export function tripStage(start: IsoDate, end: IsoDate, today: IsoDate): TripStage {
  return today < start ? "before" : today > end ? "after" : "during";
}

/** The plan for a trip with a budget, or null for one without. */
export function tripPlan(
  trip: { budgetPence: number | null; costs: TripCost[]; start: IsoDate; end: IsoDate },
  spentPence: number,
  today: IsoDate,
): TripPlan | null {
  if (trip.budgetPence === null) return null;
  const days = daysBetween(trip.start, trip.end) + 1;
  const stage = tripStage(trip.start, trip.end, today);
  const knownPence = knownCostsPence(trip.costs);
  const spendingPence = Math.max(0, trip.budgetPence - knownPence);
  const leftPence = trip.budgetPence - knownPence - spentPence;
  const dayIndex = stage === "during" ? daysBetween(trip.start, today) + 1 : 0;
  const daysLeft = stage === "before" ? days : stage === "during" ? days - dayIndex + 1 : 0;
  const perDayPence =
    stage === "before" ? Math.floor(spendingPence / days) : stage === "during" ? Math.max(0, Math.floor(leftPence / daysLeft)) : 0;
  return { stage, days, dayIndex, daysLeft, knownPence, spendingPence, leftPence, perDayPence, leftoverPence: stage === "after" ? leftPence : 0 };
}

/** What each bar of a trip's spending chart is: a day up to about 6 weeks (45 days), a week up to about 4 months (120 days), else a month. */
export function chartBuckets(start: IsoDate, end: IsoDate): "day" | "week" | "month" {
  const days = daysBetween(start, end) + 1;
  return days <= 45 ? "day" : days <= 120 ? "week" : "month";
}

/**
 * Before a trip: what to set aside each month to have `neededPence` by `by` (the trip's start),
 * one payment for each month that starts before it (at least one), rounded up to the penny.
 */
export function monthlyToSave(neededPence: number, today: IsoDate, by: IsoDate): number {
  if (neededPence <= 0) return 0;
  const month = (d: IsoDate) => Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7));
  const months = Math.max(1, month(by) - month(today));
  return Math.ceil(neededPence / months);
}
