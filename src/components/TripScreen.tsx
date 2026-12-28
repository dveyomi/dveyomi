"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition, type ReactNode } from "react";
import { useI18n } from "@/i18n/client";
import { Emphasis, FormError, ScreenHeader, SegmentedControl, Tip, Toast } from "@/components/ds";
import { knownCostsPence, tripPlan, type IsoDate } from "@/lib/calc";
import { takePaidBeforeToast } from "./paidBeforeToast";
import type { Trip, TripCash, TripCostView, TripEnding as Ending, TripTxn } from "@/lib/data/trips";
import type { TripCostInput } from "@/lib/validation/trip";
import type { FundView } from "@/lib/data/funds";
import { FundMoneySheet } from "./FundMoneySheet";
import { TripCostSheet } from "./TripCostSheet";
import { CashAnswerRows, TripCashCards, useCashAnswerLine } from "./TripCashEnding";
import { TripEnding } from "./TripEnding";
import { TripSummaryTab } from "./TripSummaryTab";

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
  /** On a trip with no budget, its expenses from before it starts (R139, H4-15). */
  paidBefore?: TripTxn[];
  /** Undo on "2 expenses added to Taiwan", kept by Paid before the trip (H4-11). */
  undoPaidBefore?: (tripId: string, ids: string[]) => Promise<Change>;
  costs: TripCostView[];
  spentPence: number;
  pot: { balancePence: number; openingPence: number } | null;
  /** The trip's own cash still in hand, a row per currency not answered yet. */
  cash: TripCash[];
  othersAveragePence: number | null;
  ending: Ending;
  /** Saving funds the leftover can go to, the suggested one first. */
  funds: { id: string; name: string; kind?: "saving" | "trip" }[];
  /** Back from H4-8 with this currency answered (?cash=TWD): its green line and toast once (H4-3c). */
  answeredCash?: string;
  addCost: (tripId: string, cost: TripCostInput) => Promise<Change & { id?: string }>;
  removeCost: (costId: string) => Promise<Change>;
  moveLeftover: (tripId: string, toFundId: string | null) => Promise<Change>;
  undoLeftover: (tripId: string) => Promise<Change>;
  undoCash: (tripId: string, currency: string) => Promise<Change>;
  /** The trip's own money, for its Add money sheet (FA1, from H3-10). */
  fund: FundView | null;
  undoTopUp: (id: string) => Promise<Change>;
  /** This budget's Left to spend, for Add money's before → after line (FA1); null without a budget. */
  leftToSpendPence?: number | null;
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
  const cashLine = useCashAnswerLine();
  const answered = p.answeredCash ? (p.ending.cash.find((c) => c.currency === p.answeredCash) ?? null) : null;
  const [toast, setToast] = useState<{ n: number; message: string; undo?: () => void } | null>(
    answered ? { n: 0, message: cashLine(answered), undo: () => runUndo(() => p.undoCash(trip.id, answered.currency)) } : null,
  );
  const [, start] = useTransition();
  // The answer's toast shows once: a reload doesn't bring it back (H4-3c).
  useEffect(() => {
    const url = new URL(window.location.href);
    if (!url.searchParams.has("cash")) return;
    url.searchParams.delete("cash");
    window.history.replaceState(null, "", url);
  }, []);

  // Back from Paid before the trip (H4-11): its toast, once, with Undo (H4-15, TS2).
  useEffect(() => {
    const kept = takePaidBeforeToast(trip.id);
    if (!kept || !p.undoPaidBefore) return;
    const undo = p.undoPaidBefore;
    // Reading the kept toast once: it belongs to this visit.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setToast((t) => ({ n: (t?.n ?? 0) + 1, message: m.paidBefore.added(kept.count, trip.name), undo: () => runUndo(() => undo(trip.id, kept.ids)) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on arrival
  }, []);

  function runUndo(undo: () => Promise<Change>) {
    start(async () => {
      const result = await undo();
      setError(result.error ?? null);
      router.refresh();
    });
  }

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
  const leftoverCard = ended && plan && trip.fundId && plan.leftoverPence >= 0 && (trip.leftoverHandledAt === null ? (p.pot?.balancePence ?? 0) > 0 : true);
  const asking = Boolean(leftoverCard) && trip.leftoverHandledAt === null;
  const ending = leftoverCard ? (
    <TripEnding
      tripId={trip.id}
      spentPence={p.spentPence + known}
      spendingPence={p.spentPence}
      days={plan.days}
      planPence={trip.budgetPence ?? 0}
      potPence={Math.max(0, p.pot?.balancePence ?? 0)}
      asking={asking}
      ending={p.ending}
      costs={p.costs}
      funds={p.funds}
      move={p.moveLeftover}
      undo={p.undoLeftover}
      freshCash={answered?.currency ?? null}
    />
  ) : undefined;
  // Over the budget, with no budget or an empty pot there's no leftover card: the cash's answers go in the top card.
  const endedRows = ended && !leftoverCard && p.ending.cash.length > 0 ? <CashAnswerRows answers={p.ending.cash} fresh={answered?.currency ?? null} /> : null;
  const cashCards = ended ? <TripCashCards tripId={trip.id} cash={p.cash} /> : null;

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
          paidBefore={p.paidBefore}
          costs={p.costs}
          spentPence={p.spentPence}
          pot={p.pot}
          cash={p.cash}
          othersAveragePence={p.othersAveragePence}
          onAddCost={() => setSheet("cost")}
          onTopUp={p.fund ? () => setSheet("topUp") : undefined}
          ending={ending}
          cashCards={cashCards}
          endedRows={endedRows}
          vsSecond={ended && !asking}
          changed={plansChanged}
          stops={p.stops}
        />
      ) : (
        p.expenses
      )}
      <TripCostSheet open={sheet === "cost"} onClose={() => setSheet(null)} onSave={saveCost} effect={plan ? effect : undefined} />
      {p.fund && sheet === "topUp" ? (
        <FundMoneySheet
          fund={p.fund}
          kind="contribution"
          today={today}
          leftToSpendPence={p.leftToSpendPence ?? null}
          onClose={() => setSheet(null)}
          onDone={(added) => {
            setSheet(null);
            if (added.kind !== "added") return;
            const amount = fmt.money(added.amountPence);
            const message = added.fromSpending ? m.saving.addedFromSpending(amount, added.name) : m.saving.addedAmount(amount, added.name);
            setToast((t) => ({ n: (t?.n ?? 0) + 1, message, undo: added.id ? () => runUndo(() => p.undoTopUp(added.id)) : undefined }));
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
          onUndo={toast.undo}
        />
      ) : null}
    </div>
  );
}
