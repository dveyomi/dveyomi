import { addDays, daysBetween, type IsoDate } from "./dates";

/**
 * A planned trip's figures (spec 2026-12-13, step 5): a budget, all in, minus the known costs
 * (flights, a stay…) leaves the spending money, shared over the trip's days. Before the trip the
 * day figure is the plan; during it, what is left over the days left (today included); after it,
 * what was left over (or how far over it went).
 */

/** A known cost. `transactionId`: the expense it was paid with (R134), already counted in the cost. */
export type TripCost = { plannedPence: number; paidPence: number | null; booked: boolean; transactionId?: string | null };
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

/**
 * What was spent on the trip, leaving out the expenses its booked costs are linked to: those are
 * already in the known costs, so a £500 flight with its expense counts £500, not £1,000 (R134, FX3).
 */
export function tripSpentPence(txns: readonly { id: string; amountPence: number }[], costs: readonly TripCost[]): number {
  const linked = new Set(costs.filter((c) => c.booked).map((c) => c.transactionId).filter((id): id is string => !!id));
  return txns.reduce((sum, t) => (linked.has(t.id) ? sum : sum + t.amountPence), 0);
}

/**
 * A trip's expenses split by date (R139): those dated before it starts were paid before the trip (flights,
 * a stay). They stay in the budget they were paid from and in the trip's list, but not in Spent so far
 * or the Each day chart.
 */
export function splitPaidBefore<T extends { date: string }>(txns: readonly T[], start: string): { during: T[]; before: T[] } {
  return { during: txns.filter((t) => t.date >= start), before: txns.filter((t) => t.date < start) };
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

export type TripPace = "on_track" | "spending_fast" | "used_up";

/** From this day of a trip, the pace so far can call it running low (R30). */
export const TRIP_PACE_FROM_DAY = 3;

/**
 * How a running trip's spending money is doing (R30, decided 16 Dec). Used up (H3-10, red) once more
 * than the pot is spent, on any day. From day 3, Spending fast (H3-9, amber) when the average spent a
 * day so far, kept up over the whole trip, would come to more than the pot: spent ÷ days so far ×
 * the trip's days > pot. It clears by itself when the pace drops back under the pot or money is
 * added (a bigger pot). Days 1 and 2 are never Spending fast: one big first day says little.
 */
export function tripPace(p: { potPence: number; spentPence: number; dayIndex: number; days: number }): TripPace {
  if (p.spentPence > p.potPence) return "used_up";
  if (p.dayIndex < TRIP_PACE_FROM_DAY) return "on_track";
  // spent / dayIndex * days > pot, in whole pence.
  return p.spentPence * p.days > p.potPence * p.dayIndex ? "spending_fast" : "on_track";
}

/** What each bar of a trip's spending chart is: a day up to about 6 weeks (45 days), a week up to about 4 months (120 days), else a month. */
export function chartBuckets(start: IsoDate, end: IsoDate): "day" | "week" | "month" {
  const days = daysBetween(start, end) + 1;
  return days <= 45 ? "day" : days <= 120 ? "week" : "month";
}

/** Whole months from today's month to the start's, at least 1 ("in 2 months", H2-3). */
export function monthsToSave(today: IsoDate, by: IsoDate): number {
  const month = (d: IsoDate) => Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7));
  return Math.max(1, month(by) - month(today));
}

/**
 * Before a trip: what to set aside each month to have `neededPence` by `by` (the trip's start),
 * one payment for each month that starts before it (at least one), rounded up to the penny.
 */
export function monthlyToSave(neededPence: number, today: IsoDate, by: IsoDate): number {
  if (neededPence <= 0) return 0;
  return Math.ceil(neededPence / monthsToSave(today, by));
}

/**
 * A coming trip's saving (H2-2, H2-3, flows "saving is behind"): behind when its pot holds less than an
 * even pace from the day the budget was set (what was saved then, up to the budget by the start) would
 * have it hold today. On track with no such day, or once it's all saved.
 */
export function tripSavingPace(p: {
  savedPence: number;
  budgetPence: number;
  openingPence: number;
  setOn: IsoDate | null;
  start: IsoDate;
  today: IsoDate;
}): "on_track" | "behind" {
  if (p.setOn === null || p.savedPence >= p.budgetPence) return "on_track";
  const span = daysBetween(p.setOn, p.start);
  if (span <= 0) return "on_track";
  const gone = Math.min(span, Math.max(0, daysBetween(p.setOn, p.today)));
  const from = Math.min(p.openingPence, p.budgetPence);
  const expected = from + ((p.budgetPence - from) * gone) / span;
  return p.savedPence < Math.floor(expected) ? "behind" : "on_track";
}

/** The day the spending money left runs out at the average a day so far (H3-9), or null. */
export function runOutDate(p: { leftPence: number; spentPence: number; daysSoFar: number; today: IsoDate }): IsoDate | null {
  if (p.leftPence <= 0 || p.spentPence <= 0 || p.daysSoFar <= 0) return null;
  return addDays(p.today, Math.floor((p.leftPence * p.daysSoFar) / p.spentPence));
}

export type StopSpending = { id: string; spentPence: number; days: number; perDayPence: number | null; now: boolean };

/**
 * What each stop of a trip cost (board FA1): its expenses by date, and a day figure over its days
 * so far (today included). A day two stops share (travel day) counts for the later stop.
 */
export function stopSpending(
  stops: { id: string; startDate: IsoDate; endDate: IsoDate }[],
  txns: { date: IsoDate; amountPence: number }[],
  today: IsoDate,
): StopSpending[] {
  const sorted = [...stops].sort((a, b) => (a.startDate < b.startDate ? -1 : a.startDate > b.startDate ? 1 : 0));
  const spent = new Map(sorted.map((s) => [s.id, 0]));
  for (const t of txns) {
    const stop = [...sorted].reverse().find((s) => s.startDate <= t.date && t.date <= s.endDate);
    if (stop) spent.set(stop.id, (spent.get(stop.id) ?? 0) + t.amountPence);
  }
  return stops.map((s) => {
    const last = today < s.endDate ? today : s.endDate;
    const days = today < s.startDate ? 0 : daysBetween(s.startDate, last) + 1;
    const spentPence = spent.get(s.id) ?? 0;
    return { id: s.id, spentPence, days, perDayPence: days > 0 ? Math.round(spentPence / days) : null, now: s.startDate <= today && today <= s.endDate };
  });
}

/**
 * Adding a stop that starts inside an earlier one and runs past its end ends that one the day before
 * (H3-17: "Chiang Mai now ends on 19 Mar"). Any other overlap is a clash (`stopClash`), never a trim.
 */
export function stopTrimmedBy<S extends { id: string; place: string; startDate: IsoDate; endDate: IsoDate }>(
  stops: S[],
  start: IsoDate,
  end: IsoDate,
): { id: string; place: string; endDate: IsoDate } | null {
  const hit = stops.find((s) => s.startDate < start && start <= s.endDate && s.endDate <= end);
  return hit ? { id: hit.id, place: hit.place, endDate: addDays(start, -1) } : null;
}

/**
 * A new trip's draft stops after its dates change (H3-15): each cut to the new dates, and those wholly
 * outside them dropped, so Create never makes the trip longer than the dates shown.
 */
export function clipStops<S extends { startDate: IsoDate; endDate: IsoDate }>(stops: S[], start: IsoDate, end: IsoDate): { kept: S[]; dropped: S[] } {
  const inside = (s: S) => s.startDate <= end && s.endDate >= start;
  return {
    kept: stops.filter(inside).map((s) => ({ ...s, startDate: s.startDate < start ? start : s.startDate, endDate: s.endDate > end ? end : s.endDate })),
    dropped: stops.filter((s) => !inside(s)),
  };
}

/**
 * The first stop a new one would share days with that trimming can't fix: one it covers, one it ends
 * inside, one it sits inside, or one starting the same day. Null when it fits (`add_trip_stop`, 0040).
 */
export function stopClash<S extends { startDate: IsoDate; endDate: IsoDate }>(stops: S[], start: IsoDate, end: IsoDate): S | null {
  return (
    [...stops]
      .sort((a, b) => (a.startDate < b.startDate ? -1 : 1))
      .find((s) => s.startDate <= end && s.endDate >= start && !(s.startDate < start && s.endDate <= end)) ?? null
  );
}
