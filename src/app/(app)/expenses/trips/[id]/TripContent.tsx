import { getServerI18n } from "@/i18n/server";
import { notFound, redirect } from "next/navigation";
import { TripEditor } from "@/components/TripEditor";
import { tripSubtitle } from "@/components/tripSubtitle";
import { TripPlanCard } from "@/components/TripPlanCard";
import { TripStops } from "@/components/TripStops";
import { TripSummary } from "@/components/TripSummary";
import { ButtonLink } from "@/components/ui";
import { tripLength } from "@/lib/calc";
import { loadCashView } from "@/lib/data/cash";
import { loadExpenseOptions } from "@/lib/data/transactions";
import { loadSavingView } from "@/lib/data/funds";
import { loadTrip, loadTripPlan, removedFromTrip, tripTransactions } from "@/lib/data/trips";
import { createClient, getUserId } from "@/lib/supabase/server";
import { getToday } from "@/lib/today";
import { addTripCostAction, addTripStopAction, handleLeftoverAction, removeFromTripAction, removeTripCostAction, removeTripStopAction, resetToAutomaticAction } from "../actions";

/** One trip (§5.12): the user's own only (another user's or an unknown id is a 404). */
export async function TripContent({ params }: { params: Promise<{ id: string }> }) {
  if (!(await getUserId())) redirect("/login");
  const [supabase, today, { id }] = await Promise.all([createClient(), getToday(), params]);
  const trip = await loadTrip(supabase, id);
  if (!trip) notFound();
  const [txns, removed, { categories }, cash, plan, saving] = await Promise.all([
    tripTransactions(supabase, trip.id),
    removedFromTrip(supabase, trip.id),
    loadExpenseOptions(supabase),
    loadCashView(supabase),
    loadTripPlan(supabase, trip.id),
    trip.budgetPence !== null ? loadSavingView(supabase, today) : Promise.resolve(null),
  ]);
  const tripFund = saving?.funds.find((f) => f.id === trip.fundId) ?? null;
  const savingFunds = (saving?.funds ?? []).filter((f) => f.kind === "saving").map((f) => ({ id: f.id, name: f.name }));
  const spentPence = txns.reduce((sum, t) => sum + t.amountPence, 0);
  const tripCurrencies = new Set(txns.flatMap((t) => (t.cash ? [t.cash.currency] : [])));
  const cashLeft = cash.pots.filter((p) => tripCurrencies.has(p.currency)).map((p) => ({ currency: p.currency, leftLocal: p.leftLocal }));
  const days = tripLength({ start: trip.startDate, end: trip.endDate });
  const { m, locale } = await getServerI18n();

  return (
    <>
      <div className="flex flex-col items-start gap-2">
        <ButtonLink href="/expenses/trips" variant="ghost" icon="chevron-left">
          {m.trips.title}
        </ButtonLink>
        <div className="flex w-full flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div className="flex min-w-0 flex-col gap-1">
            <h1 className="text-title font-semibold break-words text-text">{trip.name}</h1>
            <p className="text-body text-muted">
              {tripSubtitle(m, locale, trip)} · {m.trips.days(days)}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {trip.fundId ? (
              <ButtonLink href="/expenses/cash/new" variant="secondary" icon="wallet">
                {m.cash.takeOut}
              </ButtonLink>
            ) : null}
            <TripEditor trip={trip} />
          </div>
        </div>
      </div>
      <TripPlanCard
        trip={trip}
        costs={plan.costs}
        fundBalancePence={tripFund?.balancePence ?? null}
        funds={savingFunds}
        spentPence={spentPence}
        today={today}
        addCost={addTripCostAction}
        removeCost={removeTripCostAction}
        handleLeftover={handleLeftoverAction}
      />
      <TripStops
        trip={trip}
        stops={plan.stops}
        txns={txns.map((t) => ({ date: t.date, amountPence: t.amountPence }))}
        today={today}
        addStop={addTripStopAction}
        removeStop={removeTripStopAction}
      />
      <TripSummary
        trip={trip}
        txns={txns}
        removed={removed}
        categories={categories}
        today={today}
        removeFromTrip={removeFromTripAction}
        resetToAutomatic={resetToAutomaticAction}
        cashLeft={cashLeft}
      />
    </>
  );
}
