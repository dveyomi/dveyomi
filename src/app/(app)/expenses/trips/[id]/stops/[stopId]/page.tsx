import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { StopLoading } from "@/components/tripsLoading";
import { StopScreen } from "@/components/TripStops";
import { loadTrip, loadTripPlan, tripTransactions } from "@/lib/data/trips";
import { createClient, getUserId } from "@/lib/supabase/server";
import { getToday } from "@/lib/today";
import { removeTripStopAction } from "../../../actions";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.trips.stopsTitle) };
}

type Params = Promise<{ id: string; stopId: string }>;

async function StopContent({ params }: { params: Params }) {
  if (!(await getUserId())) redirect("/login");
  const [supabase, today, { id, stopId }] = await Promise.all([createClient(), getToday(), params]);
  const trip = await loadTrip(supabase, id);
  if (!trip) notFound();
  const [plan, txns] = await Promise.all([loadTripPlan(supabase, trip.id), tripTransactions(supabase, trip.id)]);
  if (!plan.stops.some((s) => s.id === stopId)) notFound();
  return (
    <StopScreen
      trip={trip}
      stops={plan.stops}
      stopId={stopId}
      txns={txns.map((t) => ({ id: t.id, name: t.name, date: t.date, amountPence: t.amountPence, category: t.categoryName, paidWith: t.paidWith }))}
      today={today}
      removeStop={removeTripStopAction}
    />
  );
}

/** One stop's spending (H3-18): Back to the trip, Spent here, and what was spent there. */
export default function Page({ params }: { params: Params }) {
  return (
    <div className="mx-auto flex w-full max-w-phone flex-col gap-4 px-4 py-4 md:py-8">
      <Suspense fallback={<StopLoading />}>
        <StopContent params={params} />
      </Suspense>
    </div>
  );
}
