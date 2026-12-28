"use client";

import type { ReactNode } from "react";
import type { IsoDate } from "@/lib/calc";
import type { Trip, TripCash, TripCostView, TripTxn } from "@/lib/data/trips";
import { tripSummaryView } from "./tripSummaryLogic";
import { HowPaidCard, PaidBeforeCard, PlanVsSpentCard, SaveForItCard, TripChartCard, TripMoneyCards, TripPlanCard } from "./tripSummaryParts";
import { TripTopCard } from "./tripTopCards";

type TripSummaryTabProps = {
  trip: Trip;
  today: IsoDate;
  /** The trip's expenses, newest first. */
  txns: TripTxn[];
  costs: TripCostView[];
  /** What the trip's expenses come to, a booked cost's own expense left out (R134). */
  spentPence: number;
  /** The trip's own money (its fund), or null without one. */
  pot: { balancePence: number; openingPence: number } | null;
  /** The trip's own cash still in hand, a row per currency (`trip_cash`). */
  cash: TripCash[];
  /** Spending a day on the user's other trips, or null with none to compare. */
  othersAveragePence: number | null;
  /** Opens the Add a cost sheet (H1-11, H3-7). */
  onAddCost: () => void;
  /** Opens Add money for the trip's pot (FA1, from H3-10). */
  onTopUp?: () => void;
  /** Ended with a budget and money left: the leftover question, its green lines or quiet rows (H4-2, H4-3, H4-5b). */
  ending?: ReactNode;
  /** Ended: a card per currency of cash still in hand (H4-2, H4-8), under the top card. */
  cashCards?: ReactNode;
  /** On a trip with no budget, its expenses dated before it starts (R139): not in Spent so far or the chart. */
  paidBefore?: TripTxn[];
  /** Ended without the leftover card: what happened to the cash, inside You spent or Over the budget. */
  endedRows?: ReactNode;
  /** Ended and nothing left to ask about the leftover: Plan vs spent second (H4-3, H4-4, H4-5b), else last (H4-2). */
  vsSecond?: boolean;
  /** A cost added while away: "Your plans changed" with its Undo (H3-8), above the pot card. */
  changed?: ReactNode;
  /** The stops card (H3-16), when the trip has stops. */
  stops?: ReactNode;
};

/**
 * A trip's Summary tab. Coming up: what's saved and what to set aside (H2-2, H2-3, FX3), or with no budget
 * what's spent and an offer to save (H2-1). Away: the spending money left, a day, and the trip's money and
 * cash (H3-5, H3-6, H3-9, H3-10, H3-19), or with no budget what's spent (H3-5n). Ended: the leftover
 * question (H4-2) or what was spent (H4-1, H4-4, H4-5). Then the plan, stops, each day and how you paid.
 */
export function TripSummaryTab(props: TripSummaryTabProps) {
  const { trip, today, txns, costs, spentPence, pot, cash, cashCards, changed, stops, onAddCost, vsSecond = false, paidBefore = [] } = props;
  const view = tripSummaryView({ trip, today, txns, costs, spentPence, cash, paidBefore });
  const ended = view.stage === "after";
  const versus = <PlanVsSpentCard costs={costs} view={view} />;
  return (
    <div className="flex flex-col gap-4">
      {changed}
      <TripTopCard
        trip={trip}
        today={today}
        costs={costs}
        view={view}
        pot={pot}
        othersAveragePence={props.othersAveragePence}
        onAddCost={onAddCost}
        onTopUp={props.onTopUp}
        ending={props.ending}
        endedRows={props.endedRows}
      />
      {ended ? cashCards : null}
      {view.stage === "before" && !view.plan ? <SaveForItCard tripId={trip.id} /> : null}
      <TripMoneyCards trip={trip} view={view} cash={cash} pot={pot} anySpent={txns.length > 0} />
      <PaidBeforeCard tripId={trip.id} view={view} />
      {ended && vsSecond ? versus : null}
      {ended ? null : <TripPlanCard trip={trip} costs={costs} view={view} onAddCost={onAddCost} />}
      {ended ? null : stops}
      <TripChartCard trip={trip} txns={txns} today={today} view={view} />
      <HowPaidCard txns={txns} cash={cash} view={view} />
      {ended && !vsSecond ? versus : null}
    </div>
  );
}
