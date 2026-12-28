import { VoiceSavedToast } from "@/components/VoiceSavedToast";
import { getServerI18n } from "@/i18n/server";
import { loadBudgetView } from "@/lib/data/budget";
import { notFound, redirect } from "next/navigation";
import { TripMenu } from "@/components/TripEditor";
import { TripExpensesTab } from "@/components/TripExpensesTab";
import { TripScreen, type TripView } from "@/components/TripScreen";
import { TripStops } from "@/components/TripStops";
import { daysBetween, flagFor, formatTripRange, splitPaidBefore, tripLength, tripSpentPence } from "@/lib/calc";
import type { Kind } from "@/lib/validation/budgetEdit";
import { loadSavingView } from "@/lib/data/funds";
import { listTrips, loadTrip, loadTripCash, loadTripEnding, loadTripPlan, removedFromTrip, tripTransactions } from "@/lib/data/trips";
import { createClient, getUserId } from "@/lib/supabase/server";
import { getToday } from "@/lib/today";
import { undoAddToFundAction } from "../../../budget/fundActions";
import {
  addTripCostAction,
  undoPaidBeforeAction,
  addTripStopAction,
  moveTripLeftoverAction,
  removeTripCostAction,
  resetToAutomaticAction,
  undoTripCashAnswerAction,
  undoTripLeftoverAction,
} from "../actions";
import { averageOf, leftoverTargets, startedTripTotals } from "../totals";

type Query = { view?: string | string[]; cash?: string | string[] };
const CURRENCY = /^[A-Z]{3}$/;

/**
 * One trip (H2-*, H3-*, H4-*): a round Back, the flag and name centred with the date line, ⋯ options;
 * then Summary / Expenses. The user's own only (another user's or an unknown id is a 404).
 */
export async function TripContent({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Query> }) {
  if (!(await getUserId())) redirect("/login");
  const [supabase, today, { id }, query] = await Promise.all([createClient(), getToday(), params, searchParams]);
  const trip = await loadTrip(supabase, id);
  if (!trip) notFound();
  const [txns, removed, categories, cash, plan, saving, trips, ending, budget] = await Promise.all([
    tripTransactions(supabase, trip.id),
    removedFromTrip(supabase, trip.id),
    supabase.from("categories").select("id, name, kind, colour, icon").order("name"),
    loadTripCash(supabase, trip.id),
    loadTripPlan(supabase, trip.id),
    trip.fundId !== null ? loadSavingView(supabase, today) : Promise.resolve(null),
    listTrips(supabase),
    today > trip.endDate ? loadTripEnding(supabase, trip.id) : Promise.resolve({ leftover: null, cash: [] }),
    // This budget's Left to spend, for Add money's before → after line (FA1, from H3-10).
    trip.fundId !== null ? loadBudgetView(supabase, today) : Promise.resolve(null),
  ]);
  if (categories.error) throw categories.error;
  const others = await startedTripTotals(supabase, trips.filter((t) => t.id !== trip.id), today);
  const fund = saving?.funds.find((f) => f.id === trip.fundId) ?? null;
  // Where the leftover can go (H4-2): Emergency savings suggested when there is one, never another trip's pot.
  const funds = leftoverTargets(saving?.funds ?? [], trip.fundId);
  // A booked cost's linked expense is in the plan's known costs already: counted once (R134).
  // With no budget, expenses from before the trip (flights, a stay) are shown on their own, not as spending (R139).
  const { during, before } = trip.budgetPence === null ? splitPaidBefore(txns, trip.startDate) : { during: txns, before: [] };
  const spentPence = tripSpentPence(during, plan.costs);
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
        menu={<TripMenu trip={trip} expenseCount={txns.length} pot={fund ? { balancePence: fund.balancePence, name: fund.name } : null} />}
        txns={during}
        paidBefore={before}
        undoPaidBefore={undoPaidBeforeAction}
        costs={plan.costs}
        spentPence={spentPence}
        pot={fund ? { balancePence: fund.balancePence, openingPence: fund.openingPence } : null}
        cash={cash}
        othersAveragePence={averageOf(others)}
        ending={ending}
        funds={funds}
        answeredCash={typeof query.cash === "string" && CURRENCY.test(query.cash) ? query.cash : undefined}
        fund={fund}
        addCost={addTripCostAction}
        removeCost={removeTripCostAction}
        moveLeftover={moveTripLeftoverAction}
        undoLeftover={undoTripLeftoverAction}
        undoCash={undoTripCashAnswerAction}
        undoTopUp={undoAddToFundAction}
        leftToSpendPence={budget?.summary?.leftToSpendPence ?? null}
        stops={
          <TripStops
            trip={trip}
            stops={plan.stops}
            txns={txns.map((t) => ({ date: t.date, amountPence: t.amountPence }))}
            today={today}
            addStop={addTripStopAction}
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
