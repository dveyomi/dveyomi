import { averagePerDay, tripDaysSoFar, type IsoDate } from "@/lib/calc";
import { tripTransactions, type Trip } from "@/lib/data/trips";
import type { createClient } from "@/lib/supabase/server";

type Db = Awaited<ReturnType<typeof createClient>>;

/** How much a started trip cost so far, what was spent today, and how many of its days have passed. */
export type TripTotal = { spentPence: number; todayPence: number; days: number };

/** Totals for the trips that have started (the latest 12; one query each, so a few at most). */
export async function startedTripTotals(supabase: Db, trips: Trip[], today: IsoDate): Promise<Map<string, TripTotal>> {
  const started = trips.filter((t) => t.startDate <= today).slice(0, 12);
  const rows = await Promise.all(
    started.map(async (t) => {
      const txns = await tripTransactions(supabase, t.id);
      const total: TripTotal = {
        spentPence: txns.reduce((sum, x) => sum + x.amountPence, 0),
        todayPence: txns.reduce((sum, x) => sum + (x.date === today ? x.amountPence : 0), 0),
        days: tripDaysSoFar({ start: t.startDate, end: t.endDate }, today),
      };
      return [t.id, total] as const;
    }),
  );
  return new Map(rows);
}

/** Spending a day across these trips' totals, leaving one out (the trip on screen), or null with none. */
export function averageOf(totals: Map<string, TripTotal>, except?: string): number | null {
  return averagePerDay([...totals].filter(([id, t]) => id !== except && t.spentPence > 0).map(([, t]) => t));
}

/**
 * Where a trip's leftover can go (H4-2), never its own pot: Emergency savings first, then the other
 * saving funds, then other trips' pots. Only a saving fund can be first, so another trip's pot is never
 * Suggested.
 */
export function leftoverTargets<F extends { id: string; name: string; kind: "saving" | "trip" }>(funds: F[], tripFundId: string | null): { id: string; name: string; kind: "saving" | "trip" }[] {
  const rank = (f: F) => (f.kind !== "saving" ? 2 : /emergency|應急|緊急/i.test(f.name) ? 0 : 1);
  return funds
    .filter((f) => f.id !== tripFundId)
    .map((f, i) => ({ f, i }))
    .sort((a, b) => rank(a.f) - rank(b.f) || a.i - b.i)
    .map(({ f }) => ({ id: f.id, name: f.name, kind: f.kind }));
}
