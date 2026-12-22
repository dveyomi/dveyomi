import { VoiceSavedToast } from "@/components/VoiceSavedToast";
import { getServerI18n } from "@/i18n/server";
import { notFound, redirect } from "next/navigation";
import { TripMenu } from "@/components/TripEditor";
import { TripExpensesTab } from "@/components/TripExpensesTab";
import { TripPlanCard } from "@/components/TripPlanCard";
import { TripStops } from "@/components/TripStops";
import { TripSummaryTab } from "@/components/TripSummaryTab";
import { TripTabs, type TripView } from "@/components/TripTabs";
import { ScreenHeader } from "@/components/ui";
import { daysBetween, flagFor, formatTripRange, tripLength, tripSpentPence } from "@/lib/calc";
import type { Kind } from "@/lib/validation/budgetEdit";
import { loadCashView } from "@/lib/data/cash";
import { loadSavingView } from "@/lib/data/funds";
import { listTrips, loadTrip, loadTripPlan, removedFromTrip, tripTransactions } from "@/lib/data/trips";
import { createClient, getUserId } from "@/lib/supabase/server";
import { getToday } from "@/lib/today";
import { addTripCostAction, addTripStopAction, handleLeftoverAction, removeTripCostAction, removeTripStopAction, resetToAutomaticAction } from "../actions";
import { averageOf, startedTripTotals } from "../totals";

/**
 * One trip (boards J08, J11, J13, J16, J20, E4–E7): a round Back, the flag and name centred, ⋯
 * options; the dates and where the trip is up to; then Summary / Expenses. The user's own only
 * (another user's or an unknown id is a 404).
 */
export async function TripContent({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ view?: string | string[] }> }) {
  if (!(await getUserId())) redirect("/login");
  const [supabase, today, { id }, query] = await Promise.all([createClient(), getToday(), params, searchParams]);
  const trip = await loadTrip(supabase, id);
  if (!trip) notFound();
  const [txns, removed, categories, cash, plan, saving, trips] = await Promise.all([
    tripTransactions(supabase, trip.id),
    removedFromTrip(supabase, trip.id),
    supabase.from("categories").select("id, name, kind, colour, icon").order("name"),
    loadCashView(supabase),
    loadTripPlan(supabase, trip.id),
    trip.budgetPence !== null ? loadSavingView(supabase, today) : Promise.resolve(null),
    listTrips(supabase),
  ]);
  if (categories.error) throw categories.error;
  const others = await startedTripTotals(supabase, trips.filter((t) => t.id !== trip.id), today);
  const tripFund = saving?.funds.find((f) => f.id === trip.fundId) ?? null;
  const savingFunds = (saving?.funds ?? []).filter((f) => f.kind === "saving").map((f) => ({ id: f.id, name: f.name }));
  // A booked cost's linked expense is in the plan's known costs already: counted once (R134).
  const spentPence = tripSpentPence(txns, plan.costs);
  const tripCurrencies = new Set(txns.flatMap((t) => (t.cash ? [t.cash.currency] : [])));
  const cashLeft = cash.pots.filter((p) => tripCurrencies.has(p.currency)).map((p) => ({ currency: p.currency, leftLocal: p.leftLocal }));
  const days = tripLength({ start: trip.startDate, end: trip.endDate });
  const { m, locale } = await getServerI18n();
  const t_ = m.trips;
  const where =
    today < trip.startDate
      ? t_.startsIn(daysBetween(today, trip.startDate))
      : today > trip.endDate
        ? `${t_.days(days)} · ${t_.finished}`
        : t_.dayOfLower(daysBetween(trip.startDate, today) + 1, days);
  const flag = trip.flag ?? flagFor(trip.name);
  const view: TripView = query.view === "expenses" ? "expenses" : "summary";

  return (
    <>
      <ScreenHeader kind="back" centred title={flag ? `${flag} ${trip.name}` : trip.name} closeLabel={t_.title} closeHref="/expenses/trips" action={<TripMenu trip={trip} />} />
      <p className="-mt-2 text-center text-caption text-muted">
        {formatTripRange(trip.startDate, trip.endDate, locale)} · {where}
      </p>
      <TripTabs
        initial={view}
        summary={
          <TripSummaryTab
            trip={trip}
            txns={txns}
            today={today}
            othersAveragePence={averageOf(others)}
            cashLeft={cashLeft}
            plan={
              trip.budgetPence !== null ? (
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
              ) : null
            }
            stops={
              <TripStops
                trip={trip}
                stops={plan.stops}
                txns={txns.map((t) => ({ date: t.date, amountPence: t.amountPence }))}
                today={today}
                addStop={addTripStopAction}
                removeStop={removeTripStopAction}
              />
            }
          />
        }
        expenses={
          <TripExpensesTab
            trip={trip}
            txns={txns}
            removed={removed}
            categories={categories.data.map((c) => ({ ...c, kind: c.kind as Kind }))}
            today={today}
            resetToAutomatic={resetToAutomaticAction}
          />
        }
      />
      <VoiceSavedToast tripName={trip.name} />
    </>
  );
}
