"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { useI18n } from "@/i18n/client";
import {
  acceptDetectionAction,
  dismissDetectionAction,
  undoDismissDetectionAction,
  undoMakeRecurringAction,
  type RecurringActionResult,
} from "@/app/(app)/expenses/recurring/actions";
import { AskCard, IconCircle, Toast } from "@/components/ds";
import type { DetectionSuggestion } from "@/lib/data/recurring";

/** How long the toast and its Undo stay. */
const TOAST_MS = 8000;

type Answered = { suggestion: DetectionSuggestion; kind: "yes" | "no"; ruleId?: string };

/**
 * The suggestion card on Expenses (E6): a name paid three times at an even gap with no recurring payment
 * yet. "Yes, add it" makes it one (E6y), "No" means it is never asked again (E6n). Either way the card goes,
 * you stay here, and a toast says what happened, with Undo bringing the card back as it was.
 */
export function RecurringSuggestions({ suggestions }: { suggestions: DetectionSuggestion[] }) {
  const { fmt, m } = useI18n();
  const a = m.recurring.ask;
  const router = useRouter();
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  // Cards brought back by Undo: shown at once, before the refreshed page lists them again.
  const [restored, setRestored] = useState<DetectionSuggestion[]>([]);
  const [answered, setAnswered] = useState<Answered | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, startBusy] = useTransition();

  useEffect(() => {
    if (!answered) return;
    const t = setTimeout(() => setAnswered(null), TOAST_MS);
    return () => clearTimeout(t);
  }, [answered]);

  async function attempt(run: () => Promise<RecurringActionResult>): Promise<RecurringActionResult | null> {
    try {
      const result = await run();
      if (result.error) {
        setError(result.error);
        return null;
      }
      return result;
    } catch {
      setError(m.recurring.answerFailed);
      return null;
    }
  }

  function answer(s: DetectionSuggestion, kind: "yes" | "no") {
    setError(null);
    startBusy(async () => {
      const result = await attempt(() => (kind === "yes" ? acceptDetectionAction(s.nameKey) : dismissDetectionAction(s.nameKey)));
      if (!result) return;
      setHidden((h) => new Set(h).add(s.nameKey));
      setRestored((r) => r.filter((x) => x.nameKey !== s.nameKey));
      setAnswered({ suggestion: s, kind, ruleId: result.ruleId });
      router.refresh();
    });
  }

  function undo(done: Answered) {
    setError(null);
    startBusy(async () => {
      const result = await attempt(() =>
        done.kind === "yes" && done.ruleId ? undoMakeRecurringAction(done.ruleId) : undoDismissDetectionAction(done.suggestion.nameKey),
      );
      if (!result) return;
      setAnswered(null);
      const key = done.suggestion.nameKey;
      setHidden((h) => {
        const next = new Set(h);
        next.delete(key);
        return next;
      });
      setRestored((r) => [...r.filter((x) => x.nameKey !== key), done.suggestion]);
      router.refresh();
    });
  }

  const listed = suggestions.filter((s) => !hidden.has(s.nameKey));
  const shown = [...listed, ...restored.filter((r) => !hidden.has(r.nameKey) && !listed.some((s) => s.nameKey === r.nameKey))];
  const toastFor = answered?.suggestion;

  return (
    <>
      {error ? (
        <p role="alert" className="text-label text-danger-fg">
          {error}
        </p>
      ) : null}
      {shown.map((s) => (
        <AskCard
          key={s.nameKey}
          icon={<IconCircle icon="repeat" tone="brand" />}
          question={a.question(s.name, s.frequency)}
          detail={a.paidOn(fmt.money(s.amountPence), s.dates.map((d) => fmt.dayMonth(d)))}
          yes={{ label: a.yes, onClick: () => answer(s, "yes") }}
          no={{ label: a.no, onClick: () => answer(s, "no") }}
          busy={busy}
        />
      ))}
      {answered && toastFor ? (
        <Toast
          message={answered.kind === "yes" ? a.added(toastFor.name) : a.dismissed(toastFor.name)}
          subline={
            answered.kind === "yes"
              ? a.addedLine(fmt.money(toastFor.amountPence), toastFor.frequency, toastFor.nextDate ? fmt.dayMonth(toastFor.nextDate) : null)
              : a.dismissedLine
          }
          onUndo={() => undo(answered)}
        />
      ) : null}
    </>
  );
}
