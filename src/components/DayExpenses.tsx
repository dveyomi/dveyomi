"use client";

import { useI18n } from "@/i18n/client";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { confirmOccurrenceAction } from "@/app/(app)/expenses/recurring/actions";
import { Icon, IconButton, ListRow, Notice } from "@/components/ui";
import { focusRing } from "@/components/ui/focus";
import { totalsByDay, type IsoDate } from "@/lib/calc";
import type { ExpenseTxn } from "@/lib/data/expenses";
import { ExpenseRow } from "./TransactionList";

/** A day shows every expense up to this many; past it, the first SHOWN and "Show N more". */
const ALL_UP_TO = 7;
const SHOWN = 6;

type DayExpensesProps = {
  day: IsoDate;
  /** That day's expenses. */
  txns: ExpenseTxn[];
  /** This view's URL, to come back to after adding or editing. */
  returnTo: string;
  onShowRecent: () => void;
  /** Under the list, e.g. "See all expenses". */
  footer?: React.ReactNode;
};

/**
 * A calendar day's expenses, under the calendar (§5.6): tap one to edit (or
 * delete) it, mark an auto-added one as checked (§5.8), or add one on that day.
 * Long days show six and "Show N more".
 */
export function DayExpenses({ day, txns: allTxns, returnTo, onShowRecent, footer }: DayExpensesProps) {
  const { fmt, m } = useI18n();
  const o = m.overview;
  const router = useRouter();
  const headingId = useId();
  const [error, setError] = useState<string | null>(null);
  /** Announced politely after marking one checked. */
  const [status, setStatus] = useState("");
  /** Marked as checked here: shown checked at once, before the refreshed page data arrives. */
  const [checked, setChecked] = useState<ReadonlySet<string>>(new Set());
  const [expanded, setExpanded] = useState(false);
  const txns = allTxns.map((t) => (checked.has(t.id) ? { ...t, unchecked: false } : t));
  const shown = expanded || txns.length <= ALL_UP_TO ? txns : txns.slice(0, SHOWN);

  async function markChecked(txn: ExpenseTxn) {
    try {
      const result = await confirmOccurrenceAction(txn.id);
      if (result.error) return setError(result.error);
      setError(null);
      setChecked((c) => new Set(c).add(txn.id));
      setStatus(o.markedChecked(txn.name));
      router.refresh();
    } catch {
      setError(o.markFailed);
    }
  }

  const dayName = fmt.weekdayDate(day);
  const shortName = fmt.shortDate(day);
  const addHref = `/expenses/new?date=${day}&returnTo=${encodeURIComponent(returnTo)}`;

  return (
    <section aria-labelledby={headingId} className="flex flex-col rounded-lg bg-card px-2 pt-1.5 pb-2">
      <div className="flex min-h-11 items-center justify-between gap-3 px-2">
        <h2 id={headingId} aria-label={dayName} className="text-body font-semibold">
          {shortName}
        </h2>
        <button
          type="button"
          onClick={onShowRecent}
          className={`-mr-2 min-h-11 rounded-field px-2 text-label font-semibold text-accent-fg ${focusRing}`}
        >
          {o.showRecent}
        </button>
      </div>
      <p role="status" className="sr-only">
        {status}
      </p>
      {error ? (
        <div role="alert" className="px-2 pb-2">
          <Notice tone="danger">{error}</Notice>
        </div>
      ) : null}
      {txns.length === 0 ? (
        <p className="px-2 pt-1 pb-2 text-label text-muted">{o.nothingOn(shortName)}</p>
      ) : (
        <>
          <p className="flex justify-between px-2 pb-1 text-caption font-semibold text-muted">
            <span>{o.count(txns.length)}</span>
            <span className="tabular-nums">{fmt.money(totalsByDay(txns).get(day) ?? 0)}</span>
          </p>
          <ul aria-label={dayName}>
            {shown.map((t, i) => (
              <li key={t.id} className={`flex items-center gap-1 ${i > 0 ? "mx-2 border-t border-border [&>div]:-ml-2" : ""}`}>
                <div className="min-w-0 flex-1">
                  <ExpenseRow txn={t} returnTo={returnTo} />
                </div>
                {t.unchecked ? (
                  <IconButton icon="check" label={o.markChecked(t.name)} onClick={() => void markChecked(t)} />
                ) : null}
              </li>
            ))}
          </ul>
          {shown.length < txns.length ? (
            <button
              type="button"
              onClick={() => setExpanded(true)}
              className={`mx-2 flex h-12 items-center justify-center gap-1 border-t border-border text-label font-semibold text-text ${focusRing}`}
            >
              {o.showMore(txns.length - shown.length)}
              <Icon name="chevron-down" size="sm" />
            </button>
          ) : null}
        </>
      )}
      <div className="mx-2 border-t border-border [&>*]:-mx-2">
        <ListRow
          href={addHref}
          chevron={false}
          tone="accent"
          lead={
            <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-pill border-2 border-dashed border-border-field text-accent-fg">
              <Icon name="plus" size="sm" />
            </span>
          }
          title={
            <>
              <span aria-hidden="true">{o.addOn(shortName)}</span>
              <span className="sr-only">{o.addOn(dayName)}</span>
            </>
          }
        />
      </div>
      {footer}
    </section>
  );
}
