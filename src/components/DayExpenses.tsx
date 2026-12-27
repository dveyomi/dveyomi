"use client";

import { useI18n } from "@/i18n/client";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { addEarlyAction, skipDateAction } from "@/app/(app)/expenses/recurring/actions";
import { Button, FieldError, IconCircle, ListCard, ListRow } from "@/components/ds";
import type { DueItem, IsoDate } from "@/lib/calc";
import type { ExpenseTxn } from "@/lib/data/expenses";
import { TxnRow } from "./TransactionList";

/** A day shows every expense up to this many; past it, the first SHOWN and "Show N more". */
const ALL_UP_TO = 7;
const SHOWN = 6;

/** The row under a day card's title: the date (13/600 Ink 2) and Show recent (B2, B3, B13). */
function DayLine({ label, onShowRecent, showRecent = true }: { label: string; onShowRecent: () => void; showRecent?: boolean }) {
  const { m } = useI18n();
  return (
    <div className="flex items-center justify-between gap-2 pt-3 text-caption font-semibold text-muted">
      <h3 className="min-w-0 truncate">{label}</h3>
      {showRecent ? (
        <span className="-mr-4">
          <Button size="card" variant="text" onClick={onShowRecent}>
            {m.overview.showRecent}
          </Button>
        </span>
      ) : null}
    </div>
  );
}

type DayExpensesProps = {
  day: IsoDate;
  today: IsoDate;
  /** That day's expenses. */
  txns: ExpenseTxn[];
  /** This view's URL, to come back to after adding or editing. */
  returnTo: string;
  onShowRecent: () => void;
};

/**
 * A tapped past day (B2), or one with nothing spent (B13): "4 expenses" or "No expenses", the date with
 * Show recent, its rows (each opens its edit form), then Add expense
 * on that day. Long days show six and "Show N more".
 */
export function DayExpenses({ day, today, txns, returnTo, onShowRecent }: DayExpensesProps) {
  const { fmt, m } = useI18n();
  const o = m.overview;
  const headingId = useId();
  const [expanded, setExpanded] = useState(false);
  const shown = expanded || txns.length <= ALL_UP_TO ? txns : txns.slice(0, SHOWN);
  const shortName = fmt.shortDate(day);

  return (
    <ListCard labelledBy={headingId}>
      <div className="flex min-h-12 items-center">
        <h2 id={headingId} className="text-heading font-semibold">
          {txns.length === 0 ? o.noneThatDay : o.count(txns.length)}
        </h2>
      </div>
      <DayLine label={shortName} onShowRecent={onShowRecent} />
      <ul aria-label={fmt.weekdayDate(day)}>
        {shown.map((t) => (
          <li key={t.id} className="border-b border-border">
            <TxnRow txn={t} today={today} returnTo={returnTo} />
          </li>
        ))}
      </ul>
      {shown.length < txns.length ? (
        <div className="flex justify-center border-b border-border">
          <Button size="card" variant="text" onClick={() => setExpanded(true)}>
            {o.showMore(txns.length - shown.length)}
          </Button>
        </div>
      ) : null}
      <ListRow
        icon={<IconCircle icon="plus" tone="brand" />}
        title={o.addOn(shortName)}
        href={`/expenses/new?date=${day}&returnTo=${encodeURIComponent(returnTo)}`}
        action
      />
    </ListCard>
  );
}

/**
 * A tapped day ahead with recurring payments due (B3): the date, "Fri 18 Dec · Due", each payment (how
 * often, amount in brand) with Add it now and Skip this month.
 */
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
        onShowRecent();
        router.refresh();
      }
    } catch {
      setError(m.recurring.failed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <ListCard labelledBy={headingId}>
      <div className="flex min-h-12 items-center">
        <h2 id={headingId} className="text-heading font-semibold">
          {fmt.shortDate(day)}
        </h2>
      </div>
      <DayLine label={u.dueHeading(fmt.shortDate(day))} onShowRecent={onShowRecent} showRecent={false} />
      {items.map((item) => (
        <div key={item.ruleId} className="flex flex-col pb-3">
          <div>
            <ListRow icon={<IconCircle icon="repeat" tone="brand" />} title={item.name} detail={u.groups[item.frequency]} amount={fmt.money(item.pence)} amountTone="due" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Button size="card" variant="primary" disabled={busy} onClick={() => void run(addEarlyAction, item)}>
              {u.addItNow}
            </Button>
            <Button size="card" variant="tonal" disabled={busy} onClick={() => void run(skipDateAction, item)}>
              {u.skipThisMonth}
            </Button>
          </div>
        </div>
      ))}
      <FieldError announce>{error}</FieldError>
    </ListCard>
  );
}
