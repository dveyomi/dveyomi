"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { useI18n } from "@/i18n/client";
import { Emphasis, FormError, ScreenHeader, SegmentedControl, Tip, Toast } from "@/components/ds";
import { knownCostsPence, tripPlan, type IsoDate } from "@/lib/calc";
import type { Trip, TripCostView, TripEnding as Ending, TripTxn } from "@/lib/data/trips";
import type { TripCostInput } from "@/lib/validation/trip";
import type { FundView } from "@/lib/data/funds";
import { FundMovementSheet } from "./FundForms";
import { TripCostSheet } from "./TripCostSheet";
import { TripEnding } from "./TripEnding";
import { TripSummaryTab, type TripCash } from "./TripSummaryTab";

export type TripView = "summary" | "expenses";
type Change = { error?: string };

type Props = {
  trip: Trip;
  today: IsoDate;
  /** The date line under the title: "4 Dec 2026 – 15 Jan 2027 · day 10 of 43". */
  subtitle: string;
  initial: TripView;
  /** The ⋯ button and its sheet (H4-6). */
  menu: ReactNode;
  expenses: ReactNode;
  stops?: ReactNode;
  txns: TripTxn[];
  costs: TripCostView[];
  spentPence: number;
  pot: { balancePence: number; openingPence: number } | null;
  cash: TripCash | null;
  othersAveragePence: number | null;
  ending: Ending;
  /** Saving funds the leftover can go to, the suggested one first. */
  funds: { id: string; name: string }[];
  /** Back from H4-8 with an answer: its line and toast once (H4-3c). */
  justAnsweredCash?: boolean;
  addCost: (tripId: string, cost: TripCostInput) => Promise<Change & { id?: string }>;
  removeCost: (costId: string) => Promise<Change>;
  moveLeftover: (tripId: string, toFundId: string | null) => Promise<Change>;
  undoLeftover: (tripId: string) => Promise<Change>;
  undoCash: (tripId: string) => Promise<Change>;
  /** The trip's own money, for its Add money sheet (FA1, from H3-10). */
  fund: FundView | null;
  undoTopUp: (id: string) => Promise<Change>;
};

/**
 * One trip (H2-*, H3-*, H4-*): a round Back to Trips, the flag and name centred with the date line, and
 * ⋯ (H4-6); then Summary / Expenses, kept in the address (?view=expenses) without a round trip. The
 * Summary opens Add a cost (H1-11, H3-7); a cost added while away says the plans changed, with Undo (H3-8).
 */
export function TripScreen(p: Props) {
  const { trip, today } = p;
  const { m, fmt } = useI18n();
  const t_ = m.trips;
  const v = m.tripView;
  const router = useRouter();
  const [view, setView] = useState<TripView>(p.initial);
  const [sheet, setSheet] = useState<"cost" | "topUp" | null>(null);
  const [changed, setChanged] = useState<{ id: string; name: string; amountPence: number; wasPence: number; nowPence: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ n: number; message: string; id?: string } | null>(null);
  const [, start] = useTransition();
  const plan = tripPlan({ budgetPence: trip.budgetPence, costs: p.costs, start: trip.startDate, end: trip.endDate }, p.spentPence, today);
  const away = plan?.stage === "during";

  function change(next: TripView) {
    setView(next);
    const url = new URL(window.location.href);
    if (next === "expenses") url.searchParams.set("view", "expenses");
    else url.searchParams.delete("view");
    window.history.replaceState(null, "", url);
  }

  /** The plan with one more cost of this amount: the spending money left and a day, before and after. */
  function effect(amountPence: number) {
    if (!plan || trip.budgetPence === null) return null;
    const after = tripPlan({ budgetPence: trip.budgetPence, costs: [...p.costs, { plannedPence: amountPence, paidPence: null, booked: false }], start: trip.startDate, end: trip.endDate }, p.spentPence, today)!;
    if (away) {
      const tip = v.costTipDuring(fmt.moneyTrim(plan.leftPence), fmt.moneyTrim(after.leftPence), fmt.moneyTrim(plan.perDayPence), fmt.moneyTrim(after.perDayPence), plan.daysLeft);
      return <Emphasis text={tip.text} bold={tip.bold} />;
    }
    const tip = v.costTipBefore(fmt.moneyTrim(plan.spendingPence), fmt.moneyTrim(after.spendingPence), fmt.moneyWhole(after.perDayPence));
    return <Emphasis text={tip.text} bold={tip.bold} />;
  }

  function saveCost(cost: TripCostInput) {
    setSheet(null);
    const was = plan?.perDayPence ?? 0;
    const amountPence = cost.booked && cost.paidPence !== null ? cost.paidPence : cost.plannedPence;
    const now = plan ? tripPlan({ budgetPence: trip.budgetPence, costs: [...p.costs, cost], start: trip.startDate, end: trip.endDate }, p.spentPence, today)!.perDayPence : 0;
    start(async () => {
      const result = await p.addCost(trip.id, cost);
      setError(result.error ?? null);
      if (result.error) return;
      if (away && result.id) setChanged({ id: result.id, name: cost.name, amountPence, wasPence: was, nowPence: now });
      router.refresh();
    });
  }

  function undoCost() {
    if (!changed) return;
    const id = changed.id;
    setChanged(null);
    start(async () => {
      const result = await p.removeCost(id);
      setError(result.error ?? null);
      router.refresh();
    });
  }

  const plansChanged = changed ? (
    <Tip tone="info" action={{ label: m.ds.undo, onClick: undoCost }}>
      <b className="font-semibold">{v.plansChanged}</b> {v.plansChangedBody(changed.name, fmt.moneyTrim(changed.amountPence), fmt.moneyTrim(changed.wasPence), fmt.moneyTrim(changed.nowPence))}
    </Tip>
  ) : null;

  const ended = today > trip.endDate;
  const known = knownCostsPence(p.costs);
  const ending =
    ended && plan && trip.fundId && plan.leftoverPence >= 0 && (trip.leftoverHandledAt === null ? (p.pot?.balancePence ?? 0) > 0 : true) ? (
      <TripEnding
        tripId={trip.id}
        spentPence={p.spentPence + known}
        days={plan.days}
        planPence={trip.budgetPence ?? 0}
        potPence={Math.max(0, p.pot?.balancePence ?? 0)}
        asking={trip.leftoverHandledAt === null}
        ending={p.ending}
        cash={p.cash}
        funds={p.funds}
        move={p.moveLeftover}
        undo={p.undoLeftover}
        undoCash={p.undoCash}
        justAnsweredCash={p.justAnsweredCash}
        cashHref={`/expenses/trips/${trip.id}/cash`}
      />
    ) : undefined;

  const flagged = trip.flag ? `${trip.flag} ${trip.name}` : trip.name;
  return (
    <div className="flex flex-col gap-4">
      <ScreenHeader kind="trip" title={flagged} subtitle={p.subtitle} backHref="/expenses/trips" action={p.menu} />
      <SegmentedControl
        label={t_.viewLabel}
        options={[
          { value: "summary", label: t_.summaryTab },
          { value: "expenses", label: t_.expenses },
        ]}
        value={view}
        onChange={change}
        size="screen"
      />
      {error ? <FormError>{error}</FormError> : null}
      {view === "summary" ? (
        <TripSummaryTab
          trip={trip}
          today={today}
          txns={p.txns}
          costs={p.costs}
          spentPence={p.spentPence}
          pot={p.pot}
          cash={p.cash}
          othersAveragePence={p.othersAveragePence}
          onAddCost={() => setSheet("cost")}
          onTopUp={p.fund ? () => setSheet("topUp") : undefined}
          ending={ending}
          changed={plansChanged}
          stops={p.stops}
        />
      ) : (
        p.expenses
      )}
      <TripCostSheet open={sheet === "cost"} onClose={() => setSheet(null)} onSave={saveCost} effect={plan ? effect : undefined} />
      {p.fund && sheet === "topUp" ? (
        <FundMovementSheet
          fund={p.fund}
          kind="contribution"
          today={today}
          onClose={() => setSheet(null)}
          onDone={(message, id) => {
            setSheet(null);
            setToast((t) => ({ n: (t?.n ?? 0) + 1, message, id }));
            router.refresh();
          }}
        />
      ) : null}
      {toast ? (
        <Toast
          key={toast.n}
          message={toast.message}
          position="above-nav"
          onClose={() => setToast(null)}
          onUndo={
            toast.id
              ? () => {
                  const id = toast.id!;
                  start(async () => {
                    const result = await p.undoTopUp(id);
                    setError(result.error ?? null);
                    router.refresh();
                  });
                }
              : undefined
          }
        />
      ) : null}
    </div>
  );
}
