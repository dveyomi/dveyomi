import { averagePerDay, tripDaysSoFar, type IsoDate } from "@/lib/calc";
import type { CashPot } from "@/lib/data/cash";
import { tripTransactions, type Trip, type TripTxn } from "@/lib/data/trips";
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

/** The trip's cash: the pot in the currency of its cash expenses, or of cash taken out of its money. */
export function tripCashPot(pots: CashPot[], txns: TripTxn[], fundId: string | null): CashPot | null {
  const currencies = new Set(txns.flatMap((t) => (t.cash ? [t.cash.currency] : [])));
  return pots.find((p) => currencies.has(p.currency) || (fundId !== null && p.withdrawals.some((w) => w.fundId === fundId))) ?? null;
}
