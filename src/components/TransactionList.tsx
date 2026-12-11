"use client";

import { Badge, ListRow, Money } from "@/components/ui";
import { useI18n } from "@/i18n/client";
import type { Messages } from "@/i18n/messages";
import type { IsoDate } from "@/lib/calc";
import { formatLocal } from "@/lib/cashCurrency";
import type { ExpenseTxn } from "@/lib/data/expenses";
import type { Locale } from "@/lib/locale";

/** The edit form for an expense, coming back to `returnTo` afterwards. */
export function editHref(id: string, returnTo: string): string {
  return `/expenses/${id}?returnTo=${encodeURIComponent(returnTo)}`;
}

/** "Groceries", "Travel · from Holiday" when it was paid from a fund (§5.7), and " · Cash ฿200.00" when paid with cash. */
export function expenseSubtitle(m: Messages, t: Pick<ExpenseTxn, "categoryName" | "fundName" | "cash">, locale: Locale): string {
  const base = t.fundName ? m.overview.fromFund(t.categoryName, t.fundName) : t.categoryName;
  return t.cash ? `${base} · ${m.cash.rowLabel(formatLocal(t.cash.amount, t.cash.currency, locale))}` : base;
}

/** One expense as a row that opens its edit form; auto-added recurring ones carry an "unchecked" marker. */
export function ExpenseRow({ txn, returnTo }: { txn: ExpenseTxn; returnTo: string }) {
  const { m, locale } = useI18n();
  return (
    <ListRow
      href={editHref(txn.id, returnTo)}
      title={txn.name}
      subtitle={
        <>
          <span>{expenseSubtitle(m, txn, locale)}</span>
          {txn.unchecked ? (
            <>
              {" "}
              <Badge tone="warning">{m.overview.unchecked}</Badge>
            </>
          ) : null}
        </>
      }
      trailing={<Money pence={txn.amountPence} />}
    />
  );
}

/** The newest few expenses (the phone's "latest" list under the calendar; a panel on desktop). */
export function LatestList({ txns, returnTo }: { txns: ExpenseTxn[]; returnTo: string }) {
  const { m } = useI18n();
  return (
    <ul aria-label={m.overview.latestExpenses} className="flex flex-col divide-y divide-border">
      {txns.map((t) => (
        <li key={t.id}>
          <ExpenseRow txn={t} returnTo={returnTo} />
        </li>
      ))}
    </ul>
  );
}

type TransactionListProps = {
  /** Newest first. */
  txns: ExpenseTxn[];
  /** Each date's total, from calc's totalsByDay. */
  dayTotals: Map<IsoDate, number>;
  today: IsoDate;
  returnTo: string;
};

/** Expenses grouped by date, newest first, each date with its total. */
export function TransactionList({ txns, dayTotals, today, returnTo }: TransactionListProps) {
  const { fmt } = useI18n();
  const groups: { date: IsoDate; txns: ExpenseTxn[] }[] = [];
  for (const t of txns) {
    const last = groups.at(-1);
    if (last?.date === t.date) last.txns.push(t);
    else groups.push({ date: t.date, txns: [t] });
  }

  return (
    <div className="flex flex-col gap-4">
      {groups.map((g) => {
        const label = fmt.relativeDay(g.date, today);
        return (
          <div key={g.date} role="group" aria-label={label} className="flex flex-col gap-1">
            <div className="flex items-baseline justify-between gap-3 px-2">
              <h3 className="text-caption font-semibold text-muted">{label}</h3>
              <span className="text-caption text-muted">
                <Money pence={dayTotals.get(g.date) ?? 0} />
              </span>
            </div>
            <ul className="flex flex-col divide-y divide-border">
              {g.txns.map((t) => (
                <li key={t.id}>
                  <ExpenseRow txn={t} returnTo={returnTo} />
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
