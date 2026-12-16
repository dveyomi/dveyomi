"use client";

import { useI18n } from "@/i18n/client";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { addEarlyAction, skipDateAction } from "@/app/(app)/expenses/recurring/actions";
import { Button } from "@/components/ui";
import { focusRing } from "@/components/ui/focus";
import type { DueItem, IsoDate } from "@/lib/calc";
import { DueRow } from "./DueRow";
import { FieldError } from "@/components/ds";

/** A tapped day ahead with recurring payments due: each can be added now or skipped this month. */
export function DueDay({ day, items, onShowRecent }: { day: IsoDate; items: DueItem[]; onShowRecent: () => void }) {
  const { fmt, m } = useI18n();
  const u = m.recurring.upcoming;
  const router = useRouter();
  const headingId = useId();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(action: typeof addEarlyAction, item: DueItem) {
    setBusy(true);
    try {
      const result = await action(item.ruleId, item.date);
      if (result?.error) setError(result.error);
      else {
        setError(null);
        router.refresh();
      }
    } catch {
      setError(m.recurring.failed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby={headingId} className="flex flex-col rounded-lg bg-card px-4 pt-1.5 pb-3">
      <div className="flex min-h-11 items-center justify-between gap-3">
        <h2 id={headingId} className="text-body font-semibold">
          {u.dueHeading(fmt.shortDate(day))}
        </h2>
        <button
          type="button"
          onClick={onShowRecent}
          className={`-mr-2 min-h-11 rounded-field px-2 text-label font-semibold text-accent-fg ${focusRing}`}
        >
          {m.overview.showRecent}
        </button>
      </div>
      <ul className="flex flex-col [&>*+*]:border-t [&>*+*]:border-border">
        {items.map((item) => (
          <DueRow key={item.ruleId} item={item}>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="primary" fullWidth disabled={busy} onClick={() => run(addEarlyAction, item)}>
                {u.addItNow}
              </Button>
              <Button variant="secondary" fullWidth disabled={busy} onClick={() => run(skipDateAction, item)}>
                {u.skipThisMonth}
              </Button>
            </div>
          </DueRow>
        ))}
      </ul>
      {error ? (
        <FieldError announce>
          {error}
        </FieldError>
      ) : null}
    </section>
  );
}
