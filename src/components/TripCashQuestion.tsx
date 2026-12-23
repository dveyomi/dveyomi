"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useI18n } from "@/i18n/client";
import { FormError, IconCircle, QuestionCard } from "@/components/ds";
import type { CashAnswer } from "@/lib/data/trips";

type Props = {
  tripId: string;
  tripName: string;
  endDate: string;
  currency: string;
  /** "NT$1,240". */
  localText: string;
  homePence: number;
  answer: (tripId: string, currency: string, answer: CashAnswer) => Promise<{ error?: string }>;
};

/**
 * H4-8 Leftover cash: what's still in your pocket at the rate you got, and what happened to it. It
 * happened already, so there's no Suggested and the button says Confirm (R17, R18). I still have it is
 * picked. Confirming goes back to the trip with its line and toast (H4-3c); Decide later goes back.
 */
export function TripCashQuestion({ tripId, tripName, endDate, currency, localText, homePence, answer }: Props) {
  const { m, fmt } = useI18n();
  const e = m.tripEnd;
  const router = useRouter();
  const [value, setValue] = useState<CashAnswer>("kept");
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const home = (m.settings.currencyNames as Record<string, string>)[fmt.currency].replace(/\s*[（(].*[）)]$/, "");
  const back = `/expenses/trips/${tripId}`;

  return (
    <>
      <QuestionCard
        icon={<IconCircle icon="banknote" tone="positive" />}
        label={e.cashStill}
        amountPence={homePence}
        context={e.atRate(localText, tripName, fmt.shortDate(endDate))}
        question={e.whatHappened}
        choices={[
          { id: "kept", label: e.kept },
          { id: "exchanged", label: e.exchanged(home) },
          { id: "spent", label: e.spent },
        ]}
        value={value}
        onChange={(id) => setValue(id as CashAnswer)}
        primary={{
          label: e.confirm,
          onClick: () => {
            if (busy) return;
            start(async () => {
              const result = await answer(tripId, currency, value);
              if (result.error) return setError(result.error);
              router.push(`${back}?cash=${currency}`);
            });
          },
        }}
        onDecideLater={() => router.push(back)}
      />
      {error ? <FormError>{error}</FormError> : null}
    </>
  );
}
