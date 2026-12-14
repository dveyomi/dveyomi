import { redirect } from "next/navigation";
import { TripsOverview, type TripFacts } from "@/components/TripsOverview";
import { loadSavingView } from "@/lib/data/funds";
import { listTrips } from "@/lib/data/trips";
import { createClient, getUserId } from "@/lib/supabase/server";
import { getToday } from "@/lib/today";
import { averageOf, startedTripTotals } from "./totals";

/** The user's trips (boards J02, J03): running now, coming up soonest first, then past. */
export async function TripsContent() {
  if (!(await getUserId())) redirect("/login");
  const [supabase, today] = await Promise.all([createClient(), getToday()]);
  const trips = await listTrips(supabase);
  const now = trips.filter((t) => t.startDate <= today && today <= t.endDate);
  // listTrips is latest first; coming up reads soonest first.
  const coming = trips.filter((t) => t.startDate > today).reverse();
  const past = trips.filter((t) => t.endDate < today);
  const [totals, saving] = await Promise.all([
    startedTripTotals(supabase, trips, today),
    coming.some((t) => t.fundId) ? loadSavingView(supabase, today) : Promise.resolve(null),
  ]);
  const balances = new Map((saving?.funds ?? []).map((f) => [f.id, f.balancePence]));
  const facts: Record<string, TripFacts> = {};
  for (const t of trips) {
    const total = totals.get(t.id);
    facts[t.id] = {
      spentPence: total?.spentPence ?? 0,
      todayPence: total?.todayPence ?? 0,
      savedPence: t.fundId ? (balances.get(t.fundId) ?? null) : null,
    };
  }
  return <TripsOverview today={today} now={now} coming={coming} past={past} facts={facts} averagePence={averageOf(totals)} />;
}
