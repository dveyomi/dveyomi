import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { EditTripLoading } from "@/components/tripsLoading";
import { ScreenHeader } from "@/components/ds";
import { TripEditForm } from "@/components/TripEditForm";
import { flagFor, tripSpentPence } from "@/lib/calc";
import { listTrips, loadTrip, loadTripPlan, tripTransactions } from "@/lib/data/trips";
import { savedKey } from "@/lib/savedKey";
import { createClient, getUserId } from "@/lib/supabase/server";
import { getToday } from "@/lib/today";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.trips.editTrip) };
}

type Query = { budget?: string | string[] };

async function EditContent({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Query> }) {
  if (!(await getUserId())) redirect("/login");
  const [supabase, today, { id }, query] = await Promise.all([createClient(), getToday(), params, searchParams]);
  const trip = await loadTrip(supabase, id);
  if (!trip) notFound();
  const [plan, txns, trips] = await Promise.all([loadTripPlan(supabase, trip.id), tripTransactions(supabase, trip.id), listTrips(supabase)]);
  const recentFlags = trips.filter((t) => t.id !== trip.id).flatMap((t) => {
    const f = t.flag ?? flagFor(t.name);
    return f ? [f] : [];
  });
  return (
    <TripEditForm
      key={savedKey(trip.name, trip.place, trip.startDate, trip.endDate, trip.flag, trip.budgetPence, query.budget)}
      trip={{ ...trip, flag: trip.flag ?? flagFor(trip.name) }}
      costs={plan.costs}
      spentPence={tripSpentPence(txns, plan.costs)}
      today={today}
      hasPot={trip.fundId !== null}
      startWithBudget={query.budget === "1"}
      recentFlags={recentFlags}
    />
  );
}

/** Edit trip (H4-10): Close, the form, Save changes. ?budget=1 opens it with the budget on (Set a budget). */
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Query> }) {
  const { m } = await getServerI18n();
  return (
    <div className="mx-auto flex w-full max-w-phone flex-col gap-4 px-4 py-4 md:py-8">
      <ScreenHeader kind="close" title={m.trips.editTrip} />
      <Suspense fallback={<EditTripLoading />}>
        <EditContent params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
