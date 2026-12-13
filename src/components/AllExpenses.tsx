"use client";

import { useI18n } from "@/i18n/client";
import Link from "next/link";
import { useState } from "react";
import { Chip, EmptyState, Icon, SearchField } from "@/components/ui";
import { focusRing } from "@/components/ui/focus";
import { totalsByDay, type IsoDate } from "@/lib/calc";
import type { ExpensesView } from "@/lib/data/expenses";
import { CategoryLooksProvider } from "./CategoryLooks";
import { ExpensesPeriodPicker } from "./ExpensesPeriodPicker";
import { expensesHref, type ExpensesTab } from "./ExpensesOverview";
import { TransactionList } from "./TransactionList";

type PaidWith = "card" | "cash";

/**
 * Every expense in a month or budget period (§5.6), grouped by day: search by
 * name, and filter by one category and by card or cash.
 */
export function AllExpenses({
  data,
  today,
  initialCategoryId = null,
  from = "calendar",
}: {
  data: ExpensesView;
  today: IsoDate;
  /** Opens filtered to this category (tapped in Analytics). */
  initialCategoryId?: string | null;
  /** The Expenses tab the back arrow returns to. */
  from?: ExpensesTab;
}) {
  const { m } = useI18n();
  const { range, window: win } = data;
  return (
    <CategoryLooksProvider categories={data.categories}>
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-1">
          <Link
            href={expensesHref({ range, month: win.month, view: from })}
            aria-label={m.overview.backToExpenses}
            className={`-ml-2.5 flex size-11 items-center justify-center rounded-pill text-text ${focusRing}`}
          >
            <Icon name="chevron-left" />
          </Link>
          <p aria-hidden="true" className="text-title font-semibold text-text">
            {m.overview.allExpenses}
          </p>
        </div>
        <div className="rounded-lg bg-card px-2 py-2.5">
          <ExpensesPeriodPicker
            data={data}
            today={today}
            hrefFor={(r, mo) => expensesHref({ range: r, month: mo, view: from, path: "/expenses/all" })}
          />
        </div>
        {/* Keyed by the window, so a new month starts with no search or filter. */}
        <Filtered
          key={`${range}-${win.month}`}
          data={data}
          today={today}
          from={from}
          initialCategoryId={data.categories.some((c) => c.id === initialCategoryId) ? initialCategoryId : null}
        />
      </div>
    </CategoryLooksProvider>
  );
}

function Filtered({
  data,
  today,
  from,
  initialCategoryId,
}: {
  data: ExpensesView;
  today: IsoDate;
  from: ExpensesTab;
  initialCategoryId: string | null;
}) {
  const { fmt, m } = useI18n();
  const o = m.overview;
  const { range, window: win, categories } = data;
  const [query, setQuery] = useState("");
  const [categoryId, setCategoryId] = useState<string | null>(initialCategoryId);
  const [paidWith, setPaidWith] = useState<PaidWith | null>(null);
  const inWindow = data.transactions.filter((t) => t.date >= win.current.start && t.date <= win.current.end);
  const needle = query.trim().toLowerCase();
  const shown = inWindow.filter(
    (t) =>
      (!needle || t.name.toLowerCase().includes(needle)) &&
      (!categoryId || t.categoryId === categoryId) &&
      (!paidWith || t.paidWith === paidWith),
  );
  // After editing an expense, come back to this list as it was filtered.
  const here = expensesHref({ range, month: win.month, view: from, path: "/expenses/all", category: categoryId });
  const total = shown.reduce((sum, t) => sum + t.amountPence, 0);
  const byName = categories.toSorted((a, b) => a.name.localeCompare(b.name));

  return (
    <>
      <SearchField label={o.search} placeholder={o.search} value={query} onChange={(e) => setQuery(e.target.value)} autoComplete="off" />
      <div role="group" aria-label={o.filters} className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
        <Chip label={o.allChip} selected={categoryId === null && paidWith === null} onClick={() => (setCategoryId(null), setPaidWith(null))} />
        {byName.map((c) => (
          <Chip key={c.id} label={c.name} selected={categoryId === c.id} onClick={() => setCategoryId((v) => (v === c.id ? null : c.id))} />
        ))}
        <span aria-hidden="true" className="my-2 w-px shrink-0 bg-border-field" />
        <Chip label={m.cash.card} selected={paidWith === "card"} onClick={() => setPaidWith((v) => (v === "card" ? null : "card"))} />
        <Chip label={m.cash.cashChoice} selected={paidWith === "cash"} onClick={() => setPaidWith((v) => (v === "cash" ? null : "cash"))} />
      </div>
      <p role="status" className="text-caption text-muted">
        {o.count(shown.length)} · {fmt.money(total)}
      </p>
      <section aria-label={o.transactions} className="rounded-lg bg-card px-2 pb-2">
        {shown.length === 0 ? (
          <EmptyState
            icon="search"
            title={inWindow.length === 0 ? o.noExpensesTitle : o.noMatchTitle}
            body={inWindow.length === 0 ? o.noExpensesBody : o.noMatchBody}
          />
        ) : (
          <TransactionList txns={shown} dayTotals={totalsByDay(shown)} today={today} returnTo={here} />
        )}
      </section>
    </>
  );
}
