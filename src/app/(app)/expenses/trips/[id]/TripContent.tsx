import { VoiceSavedToast } from "@/components/VoiceSavedToast";
import { getServerI18n } from "@/i18n/server";
import { notFound, redirect } from "next/navigation";
import { TripMenu } from "@/components/TripEditor";
import { TripExpensesTab } from "@/components/TripExpensesTab";
import { TripScreen, type TripView } from "@/components/TripScreen";
import { TripStops } from "@/components/TripStops";
import { daysBetween, flagFor, formatTripRange, tripLength, tripSpentPence } from "@/lib/calc";
import type { Kind } from "@/lib/validation/budgetEdit";
import { loadCashView } from "@/lib/data/cash";
import { loadSavingView } from "@/lib/data/funds";
import { listTrips, loadTrip, loadTripEnding, loadTripPlan, removedFromTrip, tripTransactions } from "@/lib/data/trips";
import { createClient, getUserId } from "@/lib/supabase/server";
import { getToday } from "@/lib/today";
import { undoAddToFundAction } from "../../../budget/fundActions";
import {
  addTripCostAction,
  addTripStopAction,
  moveTripLeftoverAction,
  removeTripCostAction,
  removeTripStopAction,
  resetToAutomaticAction,
  undoTripCashAnswerAction,
  undoTripLeftoverAction,
} from "../actions";
import { averageOf, startedTripTotals, tripCashPot } from "../totals";

type Query = { view?: string | string[]; cash?: string | string[] };

/**
 * One trip (H2-*, H3-*, H4-*): a round Back, the flag and name centred with the date line, ⋯ options;
 * then Summary / Expenses. The user's own only (another user's or an unknown id is a 404).
 */
export async function TripContent({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Query> }) {
  if (!(await getUserId())) redirect("/login");
  const [supabase, today, { id }, query] = await Promise.all([createClient(), getToday(), params, searchParams]);
  const trip = await loadTrip(supabase, id);
  if (!trip) notFound();
  const [txns, removed, categories, cashView, plan, saving, trips, ending] = await Promise.all([
    tripTransactions(supabase, trip.id),
    removedFromTrip(supabase, trip.id),
    supabase.from("categories").select("id, name, kind, colour, icon").order("name"),
    loadCashView(supabase),
    loadTripPlan(supabase, trip.id),
    trip.fundId !== null ? loadSavingView(supabase, today) : Promise.resolve(null),
    listTrips(supabase),
    today > trip.endDate ? loadTripEnding(supabase, trip.id) : Promise.resolve({ leftover: null, cash: null }),
  ]);
  if (categories.error) throw categories.error;
  const others = await startedTripTotals(supabase, trips.filter((t) => t.id !== trip.id), today);
  const fund = saving?.funds.find((f) => f.id === trip.fundId) ?? null;
  // Where the leftover can go (H4-2): Emergency savings suggested when there is one, then the other funds.
  const funds = (saving?.funds ?? [])
    .filter((f) => f.id !== trip.fundId)
    .map((f) => ({ id: f.id, name: f.name, first: /emergency|應急|緊急/i.test(f.name) && f.kind === "saving" }))
    .sort((a, b) => Number(b.first) - Number(a.first))
    .map(({ id, name }) => ({ id, name }));
  // A booked cost's linked expense is in the plan's known costs already: counted once (R134).
  const spentPence = tripSpentPence(txns, plan.costs);
  const pot = tripCashPot(cashView.pots, txns, trip.fundId);
  const cash = pot ? { currency: pot.currency, leftLocal: pot.leftLocal, leftHomePence: pot.leftHome } : null;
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
      <TripScreen
        trip={{ ...trip, flag }}
        today={today}
        subtitle={`${formatTripRange(trip.startDate, trip.endDate, locale)} · ${where}`}
        initial={view}
        menu={<TripMenu trip={trip} expenseCount={txns.length} potPence={fund?.balancePence ?? null} />}
        txns={txns}
        costs={plan.costs}
        spentPence={spentPence}
        pot={fund ? { balancePence: fund.balancePence, openingPence: fund.openingPence } : null}
        cash={cash}
        othersAveragePence={averageOf(others)}
        ending={ending}
        funds={funds}
        justAnsweredCash={query.cash === "answered"}
        fund={fund}
        addCost={addTripCostAction}
        removeCost={removeTripCostAction}
        moveLeftover={moveTripLeftoverAction}
        undoLeftover={undoTripLeftoverAction}
        undoCash={undoTripCashAnswerAction}
        undoTopUp={undoAddToFundAction}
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
