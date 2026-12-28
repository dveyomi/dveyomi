"use client";

import { useI18n } from "@/i18n/client";
import { BannerCard, IconCircle, LeftoverLine, LeftoverRow } from "@/components/ds";
import { formatLocal } from "@/lib/cashCurrency";
import type { CashAnswerView, TripCash } from "@/lib/data/trips";

/** "£30.35 cash kept for your next trip": the green line and the toast after H4-8 (H4-3c). */
export function useCashAnswerLine(): (a: CashAnswerView) => string {
  const { m, fmt } = useI18n();
  const e = m.tripEnd;
  return (a) => {
    const amount = fmt.money(a.homePence);
    return a.answer === "kept" ? e.cashKept(amount) : a.answer === "exchanged" ? e.cashExchanged(amount) : e.cashSpent(amount);
  };
}

/**
 * After a trip, a card per currency of its own cash still in hand (H4-2's "£30.35 cash still in your
 * pocket"), each opening H4-8 for that currency. Shown whenever the trip has ended with cash left, over
 * budget, with no budget or with an empty pot too.
 */
export function TripCashCards({ tripId, cash }: { tripId: string; cash: TripCash[] }) {
  const { m, fmt, locale } = useI18n();
  const e = m.tripEnd;
  if (cash.length === 0) return null;
  return (
    <>
      {cash.map((c) => (
        <BannerCard
          key={c.currency}
          icon={<IconCircle icon="banknote" tone={2} />}
          title={e.cashInPocket(fmt.money(c.leftHomePence))}
          detail={e.cashLeftOver(formatLocal(c.leftLocal, c.currency, locale))}
          action={{ label: e.decide, href: `/expenses/trips/${tripId}/cash?currency=${c.currency}` }}
        />
      ))}
    </>
  );
}

/**
 * What happened to each currency's cash: the green line right after answering (H4-3c), else a quiet row
 * (H4-5b). `fresh` is the currency just answered, or true for all (the leftover was just moved too).
 */
export function CashAnswerRows({ answers, fresh }: { answers: CashAnswerView[]; fresh?: string | boolean | null }) {
  const { m } = useI18n();
  const e = m.tripEnd;
  const line = useCashAnswerLine();
  return (
    <>
      {answers.map((a) =>
        fresh === true || a.currency === fresh ? (
          <LeftoverLine key={a.currency}>{line(a)}</LeftoverLine>
        ) : (
          <LeftoverRow
            key={a.currency}
            amountPence={a.homePence}
            label={e.cashLeftOverWord}
            where={a.answer === "kept" ? e.keptRow : a.answer === "exchanged" ? e.exchangedRow : e.spentRow}
          />
        ),
      )}
    </>
  );
}
