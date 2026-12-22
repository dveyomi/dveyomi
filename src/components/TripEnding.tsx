"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useI18n } from "@/i18n/client";
import { BannerCard, FormError, IconCircle, LeftoverLine, LeftoverRow, ListPickerSheet, QuestionCard, Toast } from "@/components/ds";
import type { TripEnding as Ending } from "@/lib/data/trips";
import { formatLocal } from "@/lib/cashCurrency";
import { TripSpentCard, type TripCash } from "./TripSummaryTab";
import type { TripCostView } from "@/lib/data/trips";

type Change = { error?: string };

type Props = {
  tripId: string;
  /** What was spent all in, and over how many days. */
  spentPence: number;
  days: number;
  planPence: number;
  /** What's still in the trip's pot. */
  potPence: number;
  /** The leftover hasn't been answered yet. */
  asking: boolean;
  ending: Ending;
  /** Cash still in hand in the trip's currency, while its question is open. */
  cash: TripCash | null;
  /** Saving funds the leftover can go to; the first is suggested. */
  funds: { id: string; name: string }[];
  move: (tripId: string, toFundId: string | null) => Promise<Change>;
  undo: (tripId: string) => Promise<Change>;
  /** H4-8 opens here, then comes back with the answer in the toast (H4-3c). */
  cashHref: string;
  /** Just answered on H4-8: show its green line and the toast once. */
  justAnsweredCash?: boolean;
  undoCash?: (tripId: string) => Promise<Change>;
  /** The trip's costs, so You spent says what it went on once answered (H4-3, H4-5b). */
  costs?: TripCostView[];
};

const SUGGESTED = "suggested";
const OTHER = "other";
const BUDGET = "budget";

/**
 * A trip that ended with money left (H4-2): the Left over question card with Emergency savings suggested,
 * another trip or fund, or back into this month's budget, plus a card for the cash still in hand (opens
 * H4-8). Moving it shows the green line and a toast with Undo (H4-3; H4-3c with the cash's line). Coming
 * back later, quiet rows say where each went (H4-5b).
 */
export function TripEnding({ tripId, spentPence, days, planPence, potPence, asking, ending, cash, funds, move, undo, cashHref, justAnsweredCash = false, undoCash, costs = [] }: Props) {
  const { m, fmt, locale } = useI18n();
  const e = m.tripEnd;
  const router = useRouter();
  const [busy, start] = useTransition();
  const [choice, setChoice] = useState<string>(funds.length > 0 ? SUGGESTED : BUDGET);
  const [otherFund, setOtherFund] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ n: number; text: string; undo: () => void } | null>(
    justAnsweredCash && ending.cash && undoCash ? { n: 0, text: cashLine(), undo: () => run(() => undoCash(tripId)) } : null,
  );
  const [fresh, setFresh] = useState(justAnsweredCash);

  function cashLine(): string {
    if (!ending.cash) return "";
    const amount = fmt.money(ending.cash.homePence);
    return ending.cash.answer === "kept" ? e.cashKept(amount) : ending.cash.answer === "exchanged" ? e.cashExchanged(amount) : e.cashSpent(amount);
  }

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

  const suggested = funds[0] ?? null;
  const target = choice === SUGGESTED ? (suggested?.id ?? null) : choice === OTHER ? otherFund : null;
  const targetName = funds.find((f) => f.id === target)?.name ?? null;

  if (asking) {
    const choices = [
      ...(suggested ? [{ id: SUGGESTED, label: suggested.name, tag: "Suggested" as const }] : []),
      ...(funds.length > 1 ? [{ id: OTHER, label: otherFund ? (funds.find((f) => f.id === otherFund)?.name ?? e.otherFund) : e.otherFund }] : []),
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
        {cash && cash.leftLocal > 0 && !ending.cash ? (
          <BannerCard
            icon={<IconCircle icon="banknote" tone={2} />}
            title={e.cashInPocket(fmt.money(cash.leftHomePence))}
            detail={e.cashLeftOver(formatLocal(cash.leftLocal, cash.currency, locale))}
            action={{ label: e.decide, href: cashHref }}
          />
        ) : null}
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
  const cashAnswer = ending.cash;
  return (
    <>
      <TripSpentCard spentPence={spentPence} spendingPence={spentPence} days={days} costs={costs} othersAveragePence={null}>
        {fresh ? (
          <>
            {leftText ? <LeftoverLine>{leftText}</LeftoverLine> : null}
            {cashAnswer ? <LeftoverLine>{cashLine()}</LeftoverLine> : null}
          </>
        ) : (
          <>
            {left ? <LeftoverRow amountPence={left.amountPence} label={e.leftOverWord} where={left.fundName ? e.movedToRow(left.fundName) : e.movedToBudgetRow} /> : null}
            {cashAnswer ? (
              <LeftoverRow
                amountPence={cashAnswer.homePence}
                label={e.cashLeftOverWord}
                where={cashAnswer.answer === "kept" ? e.keptRow : cashAnswer.answer === "exchanged" ? e.exchangedRow : e.spentRow}
              />
            ) : null}
          </>
        )}
      </TripSpentCard>
      {error ? <FormError>{error}</FormError> : null}
      {cash && cash.leftLocal > 0 && !ending.cash ? (
        <BannerCard
          icon={<IconCircle icon="banknote" tone={2} />}
          title={e.cashInPocket(fmt.money(cash.leftHomePence))}
          detail={e.cashLeftOver(formatLocal(cash.leftLocal, cash.currency, locale))}
          action={{ label: e.decide, href: cashHref }}
        />
      ) : null}
      {toast ? <Toast key={toast.n} message={toast.text} onUndo={toast.undo} position="above-nav" onClose={() => setToast(null)} /> : null}
    </>
  );
}
