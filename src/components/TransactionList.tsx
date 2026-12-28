"use client";

import { DayHeader, ExpenseRow } from "@/components/ds";
import { useI18n } from "@/i18n/client";
import type { Messages } from "@/i18n/messages";
import type { IsoDate } from "@/lib/calc";
import { formatLocal } from "@/lib/cashCurrency";
import type { ExpenseTxn } from "@/lib/data/expenses";
import type { Locale } from "@/lib/locale";
import { keepOpened } from "@/lib/openedRow";
import { useCategoryLook } from "./CategoryLooks";

/** The edit form for an expense, coming back to `returnTo` afterwards. */
export function editHref(id: string, returnTo: string): string {
  return `/expenses/${id}?returnTo=${encodeURIComponent(returnTo)}`;
}

/** "Groceries", "Travel · from Holiday" when it was paid from a fund (§5.7), and " · Cash ฿200.00" when paid with cash. */
export function expenseSubtitle(m: Messages, t: Pick<ExpenseTxn, "categoryName" | "fundName" | "cash">, locale: Locale): string {
  const base = t.fundName ? m.overview.fromFund(t.categoryName, t.fundName) : t.categoryName;
  return t.cash ? `${base} · ${m.cash.rowLabel(formatLocal(t.cash.amount, t.cash.currency, locale))}` : base;
}

/** Under a row's amount: "Card", "Cash NT$80", or "From Holiday" when a fund paid (R60). */
function paidWithLabel(m: Messages, t: Pick<ExpenseTxn, "fundName" | "paidWith" | "cash">, locale: Locale): string {
  if (t.fundName) return m.category.fromFundShort(t.fundName);
  if (t.paidWith === "cash") return t.cash ? `${m.cash.cashChoice} ${formatLocal(t.cash.amount, t.cash.currency, locale)}` : m.cash.cashChoice;
  return m.cash.card;
}

/** One expense as a ds ExpenseRow that opens its edit form; a payment added on its due day reads Automatic (R38a). */
export function TxnRow({ txn, today, returnTo }: { txn: ExpenseTxn; today: IsoDate; returnTo: string }) {
  const { m, fmt, locale } = useI18n();
  const look = useCategoryLook(txn.categoryId);
  const href = editHref(txn.id, returnTo);
  const icon = look?.icon ?? "tag";
  return (
    <ExpenseRow
      id={txn.id}
      expense={txn}
      icon={icon}
      colour={look?.series ?? "other"}
      paidWith={txn.automatic ? m.overview.automatic : paidWithLabel(m, txn, locale)}
      href={href}
      onOpen={() => keepOpened(href, { name: txn.name, pence: txn.amountPence, cash: txn.cash, category: { name: txn.categoryName, icon }, dateLabel: fmt.dateLabel(txn.date, today), expense: txn })}
    />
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

/**
 * Expenses grouped by day, newest first (B1 Recent, B5, a trip's list): a ds DayHeader with the day's
 * whole total, then its rows, with dividers between a day's rows and none across days (R60).
 */
export function TransactionList({ txns, dayTotals, today, returnTo }: TransactionListProps) {
  const groups: { date: IsoDate; txns: ExpenseTxn[] }[] = [];
  for (const t of txns) {
    const last = groups.at(-1);
    if (last?.date === t.date) last.txns.push(t);
    else groups.push({ date: t.date, txns: [t] });
  }
  return (
    <div className="flex flex-col">
      {groups.map((g) => (
        <section key={g.date}>
          <DayHeader date={g.date} today={today} totalPence={dayTotals.get(g.date) ?? 0} />
          <ul>
            {g.txns.map((t, i) => (
              <li key={t.id} className={i > 0 ? "border-t border-border" : undefined}>
                <TxnRow txn={t} today={today} returnTo={returnTo} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
