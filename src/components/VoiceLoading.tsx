"use client";

import { Button, Chip, TextArea } from "@/components/ds";
import { useI18n } from "@/i18n/client";
import { symbolOf } from "@/lib/cashCurrency";
import { formFacts } from "@/lib/formFacts";
import { LoadingScreen } from "./loadingParts";

/**
 * Add by voice's first screen (C11) while it loads (R111). Drawn apart from VoiceEntry on purpose: opening that
 * one finishes an Undo, which deletes expenses, and must happen once.
 */
export function VoiceLoading() {
  const { m, locale } = useI18n();
  const v = m.voice;
  const facts = formFacts();
  const trip = facts?.trips.find((t) => t.startDate <= facts.today && facts.today <= t.endDate);
  const cash = Object.entries(facts?.cashSources ?? {}).find(([, sources]) => sources.some((s) => s.leftLocal > 0))?.[0];
  const chips = [v.todayUnless, ...(trip ? [v.tripChip(trip.name)] : []), trip && cash ? v.cashMeans(symbolOf(cash, locale)) : v.cardUnless];
  return (
    <LoadingScreen kind="back" title={v.title} backHref="/expenses">
      <p className="text-row text-muted">{v.intro}</p>
      <TextArea label={v.label} value="" onChange={() => {}} placeholder={v.placeholder} />
      <div className="-mt-1 flex flex-wrap gap-2">
        {chips.map((words) => (
          <Chip key={words} size="read" tone="neutral">
            {words}
          </Chip>
        ))}
      </div>
      <Button size="bottom" variant="primary" disabled>
        {v.read}
      </Button>
    </LoadingScreen>
  );
}
