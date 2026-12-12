"use client";

import { useI18n } from "@/i18n/client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { removeExpenseAction } from "@/app/(app)/expenses/actions";
import { confirmOccurrenceAction } from "@/app/(app)/expenses/recurring/actions";
import { Button, Card, ConfirmDialog, Icon, IconButton, Notice } from "@/components/ui";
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
 * A calendar day's expenses, under the calendar (§5.6): tap one to edit it,
 * delete it, mark an auto-added one as checked (§5.8), or add one on that day.
 * Long days show six and "Show N more".
 */
export function DayExpenses({ day, txns: allTxns, returnTo, onShowRecent, footer }: DayExpensesProps) {
  const { fmt, m } = useI18n();
  const o = m.overview;
  const router = useRouter();
  const headingId = useId();
  const [confirming, setConfirming] = useState<ExpenseTxn | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Announced politely after a delete, since the row simply disappears. */
  const [status, setStatus] = useState("");
  /** Deleted here: hidden at once, before the refreshed page data arrives. */
  const [removed, setRemoved] = useState<ReadonlySet<string>>(new Set());
  /** Marked as checked here: shown checked at once, before the refreshed page data arrives. */
  const [checked, setChecked] = useState<ReadonlySet<string>>(new Set());
  const [expanded, setExpanded] = useState(false);
  /** Where focus goes after a delete: a row's delete button (by expense id), or "add". */
  const focusAfter = useRef<string | null>(null);
  const body = useRef<HTMLDivElement>(null);
  const txns = allTxns
    .filter((t) => !removed.has(t.id))
    .map((t) => (checked.has(t.id) ? { ...t, unchecked: false } : t));
  const shown = expanded || txns.length <= ALL_UP_TO ? txns : txns.slice(0, SHOWN);

  // After a delete hides its row: focus moves to a neighbour or to the add row.
  useEffect(() => {
    const id = focusAfter.current;
    if (!id) return;
    focusAfter.current = null;
    const target =
      id === "add"
        ? body.current?.querySelector<HTMLElement>("[data-add-expense]")
        : body.current?.querySelector<HTMLElement>(`[data-delete-for="${id}"]`);
    target?.focus();
  }, [removed]);

  async function remove() {
    if (!confirming || deleting) return;
    const txn = confirming;
    const at = txns.findIndex((t) => t.id === txn.id);
    const next = txns[at + 1] ?? txns[at - 1] ?? null;
    setDeleting(true);
    try {
      const result = await removeExpenseAction(txn.id);
      if (result.error) {
        setError(result.error);
        return;
      }
      setError(null);
      setRemoved((r) => new Set(r).add(txn.id));
      setStatus(`${txn.name} deleted`);
      focusAfter.current = next ? next.id : "add";
      router.refresh();
    } catch {
      setError(o.deleteFailed);
    } finally {
      setDeleting(false);
      setConfirming(null);
    }
  }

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
  const addHref = `/expenses/new?date=${day}&returnTo=${encodeURIComponent(returnTo)}`;

  return (
    <Card as="section" labelledBy={headingId} className="px-2">
      <div ref={body} className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3 px-2">
        <h2 id={headingId} className="text-caption font-semibold text-muted">
          {dayName}
        </h2>
        <Button variant="ghost" onClick={onShowRecent}>
          {o.showRecent}
        </Button>
      </div>
      <p role="status" className="sr-only">
        {status}
      </p>
      {error ? (
        <div role="alert" className="px-2">
          <Notice tone="danger">{error}</Notice>
        </div>
      ) : null}
      {txns.length === 0 ? (
        <p className="px-2 py-2 text-body text-muted">{o.nothingOn(dayName)}</p>
      ) : (
        <>
          <p className="px-2 text-body text-muted">
            {o.count(txns.length)} · {fmt.money(totalsByDay(txns).get(day) ?? 0)}
          </p>
          <ul aria-label={dayName} className="flex flex-col divide-y divide-border">
            {shown.map((t) => (
              <li key={t.id} className="flex items-center gap-1">
                <div className="min-w-0 flex-1">
                  <ExpenseRow txn={t} returnTo={returnTo} />
                </div>
                {t.unchecked ? (
                  <IconButton icon="check" label={o.markChecked(t.name)} onClick={() => void markChecked(t)} />
                ) : null}
                <IconButton
                  icon="trash"
                  label={o.deleteName(t.name)}
                  data-delete-for={t.id}
                  onClick={() => setConfirming(t)}
                />
              </li>
            ))}
          </ul>
          {shown.length < txns.length ? (
            <Button variant="ghost" onClick={() => setExpanded(true)}>
              {o.showMore(txns.length - shown.length)}
            </Button>
          ) : null}
        </>
      )}
      <Link
        href={addHref}
        data-add-expense
        className={`flex min-h-12 items-center gap-3 rounded-md px-2 text-body font-semibold text-accent-fg hover:bg-card-raised ${focusRing}`}
      >
        <span aria-hidden="true" className="flex size-9 items-center justify-center rounded-pill border-2 border-dashed border-border-strong">
          <Icon name="plus" size="sm" />
        </span>
        {o.addOn(dayName)}
      </Link>
      {footer}
      </div>
      <ConfirmDialog
        open={confirming !== null}
        title={o.deleteTitle}
        body={confirming ? o.deleteBody(confirming.name, fmt.money(confirming.amountPence)) : ""}
        confirmLabel={deleting ? o.deleting : o.delete}
        tone="danger"
        onConfirm={() => void remove()}
        onCancel={() => setConfirming(null)}
      />
    </Card>
  );
}
