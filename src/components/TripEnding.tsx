"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useI18n } from "@/i18n/client";
import { FormError, LeftoverLine, LeftoverRow, ListPickerSheet, QuestionCard, Toast } from "@/components/ds";
import type { TripCostView, TripEnding as Ending } from "@/lib/data/trips";
import { CashAnswerRows } from "./TripCashEnding";
import { TripSpentCard } from "./TripSummaryTab";

type Change = { error?: string };

type Props = {
  tripId: string;
  /** What was spent all in, and over how many days. */
  spentPence: number;
  /** The spending alone (all in less the costs), for the comparison with other trips. */
  spendingPence?: number;
  days: number;
  planPence: number;
  /** What's still in the trip's pot. */
  potPence: number;
  /** The leftover hasn't been answered yet. */
  asking: boolean;
  ending: Ending;
  /** Funds the leftover can go to (`leftoverTargets`); the first is suggested when it's a saving fund. */
  funds: { id: string; name: string; kind?: "saving" | "trip" }[];
  move: (tripId: string, toFundId: string | null) => Promise<Change>;
  undo: (tripId: string) => Promise<Change>;
  /** The currency just answered on H4-8: the green lines once (H4-3c; its toast is the trip screen's). */
  freshCash?: string | null;
  /** The trip's costs, so You spent says what it went on once answered (H4-3, H4-5b). */
  costs?: TripCostView[];
};

const SUGGESTED = "suggested";
const OTHER = "other";
const BUDGET = "budget";

/**
 * A trip that ended with money left (H4-2): the Left over question card with Emergency savings suggested,
 * another trip or fund, or back into this month's budget (the cash cards are the trip screen's). Moving it
 * shows the green line and a toast with Undo (H4-3; H4-3c with the cash's line). Coming back later, quiet
 * rows say where each went (H4-5b).
 */
export function TripEnding({ tripId, spentPence, spendingPence = spentPence, days, planPence, potPence, asking, ending, funds, move, undo, freshCash = null, costs = [] }: Props) {
  const { m, fmt } = useI18n();
  const e = m.tripEnd;
  const router = useRouter();
  const [busy, start] = useTransition();
  // Only a saving fund is suggested, never another trip's pot.
  const suggested = funds[0] && funds[0].kind !== "trip" ? funds[0] : null;
  const [choice, setChoice] = useState<string>(suggested ? SUGGESTED : BUDGET);
  const [otherFund, setOtherFund] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ n: number; text: string; undo: () => void } | null>(null);
  const [fresh, setFresh] = useState(freshCash !== null);

  function run(change: () => Promise<Change>, after?: () => void) {
    start(async () => {
      const result = await change();
      setError(result.error ?? null);
      if (!result.error) {
        after?.();
        router.refresh();
      }
    });
  }

  const target = choice === SUGGESTED ? (suggested?.id ?? null) : choice === OTHER ? otherFund : null;
  const targetName = funds.find((f) => f.id === target)?.name ?? null;

  if (asking) {
    const choices = [
      ...(suggested ? [{ id: SUGGESTED, label: suggested.name, tag: "Suggested" as const }] : []),
      ...(funds.length > (suggested ? 1 : 0) ? [{ id: OTHER, label: otherFund ? (funds.find((f) => f.id === otherFund)?.name ?? e.otherFund) : e.otherFund }] : []),
      { id: BUDGET, label: e.backToBudget },
    ];
    return (
      <div className="flex flex-col gap-4">
        <QuestionCard
          label={e.leftOver}
          amountPence={potPence}
          context={e.spentOfPlan(fmt.money(spentPence), fmt.moneyWhole(planPence))}
          question={e.whereRest}
          choices={choices}
          value={choice}
          onChange={(id) => {
            setChoice(id);
            if (id === OTHER) setPicking(true);
          }}
          primary={{
            label: e.move(fmt.money(potPence)),
            onClick: () => {
              if (busy || (choice === OTHER && !otherFund)) return setPicking(choice === OTHER);
              const amount = fmt.money(potPence);
              const text = target && targetName ? e.toastMoved(amount, targetName) : e.toastMovedBudget(amount);
              run(
                () => move(tripId, target),
                () => {
                  setFresh(true);
                  setToast((t) => ({ n: (t?.n ?? 0) + 1, text, undo: () => run(() => undo(tripId), () => setFresh(false)) }));
                },
              );
            },
          }}
          onDecideLater={() => router.push("/expenses/trips")}
        />
        {error ? <FormError>{error}</FormError> : null}
        <ListPickerSheet
          open={picking}
          title={e.pickFund}
          options={funds.map((f) => ({ value: f.id, name: f.name }))}
          value={otherFund ?? ""}
          pickCloses
          onChange={(id: string) => {
            setOtherFund(id);
            setChoice(OTHER);
            setPicking(false);
          }}
          onClose={() => setPicking(false)}
        />
        {toast ? <Toast key={toast.n} message={toast.text} onUndo={toast.undo} position="above-nav" onClose={() => setToast(null)} /> : null}
      </div>
    );
  }

  const left = ending.leftover;
  const leftText = left ? (left.fundName ? e.movedTo(fmt.money(left.amountPence), left.fundName) : e.movedToBudget(fmt.money(left.amountPence))) : null;
  return (
    <>
      <TripSpentCard spentPence={spentPence} spendingPence={spendingPence} days={days} costs={costs} othersAveragePence={null}>
        {fresh ? (leftText ? <LeftoverLine>{leftText}</LeftoverLine> : null) : left ? (
          <LeftoverRow amountPence={left.amountPence} label={e.leftOverWord} where={left.fundName ? e.movedToRow(left.fundName) : e.movedToBudgetRow} />
        ) : null}
        <CashAnswerRows answers={ending.cash} fresh={fresh ? true : null} />
      </TripSpentCard>
      {error ? <FormError>{error}</FormError> : null}
      {toast ? <Toast key={toast.n} message={toast.text} onUndo={toast.undo} position="above-nav" onClose={() => setToast(null)} /> : null}
    </>
  );
}
