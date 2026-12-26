"use client";

import { useI18n } from "@/i18n/client";
import { useState } from "react";
import { Card, CategoryPill, EmptyState, ListCard, ScreenHeader, SearchField } from "@/components/ds";
import { totalsByDay, type IsoDate } from "@/lib/calc";
import type { ExpensesView } from "@/lib/data/expenses";
import { CategoryLooksProvider } from "./CategoryLooks";
import { ExpensesPeriodPicker } from "./ExpensesPeriodPicker";
import { expensesHref } from "./expensesOverviewLogic";
import { TransactionList } from "./TransactionList";
import { KeptExpenseToast } from "./KeptExpenseToast";
import { ExpenseRowsCard } from "./ExpensesLoading";
import { PeriodFigures } from "./PeriodFigures";
import { usePeriodSwitch } from "./usePeriodSwitch";

type PaidWith = "card" | "cash";

/**
 * All expenses (B5, B12): Back, the title, the period in its card, then search, filter chips (All, each
 * category, Card and Cash), the count and total, and every expense by day. With none in the period, the
 * period card says so and offers Add expense.
 */
export function AllExpenses({ data, today }: { data: ExpensesView; today: IsoDate }) {
  const { m } = useI18n();
  const o = m.overview;
  const { range, window: win } = data;
  const here = expensesHref({ range, month: win.month, path: "/expenses/all" });
  const inWindow = data.transactions.filter((t) => t.date >= win.current.start && t.date <= win.current.end);
  const period = usePeriodSwitch({ range, month: win.month });
  const picker = <ExpensesPeriodPicker data={data} period={period} today={today} hrefFor={(r, mo) => expensesHref({ range: r, month: mo, path: "/expenses/all" })} />;
  return (
    <CategoryLooksProvider categories={data.categories}>
      <div className="flex flex-col gap-4">
        <ScreenHeader kind="back" title={o.allExpenses} backHref={expensesHref({ range, month: win.month })} />
        <KeptExpenseToast today={today} />
        <Card padding="sides" layout="py-1.5">
          {picker}
          {inWindow.length === 0 && !period.loading ? (
            <EmptyState icon="receipt" title={o.noExpensesTitle} body={o.allEmptyBody} action={{ label: o.addExpense, href: `/expenses/new?returnTo=${encodeURIComponent(here)}` }} />
          ) : null}
        </Card>
        {/* Keyed by the window, so a new period starts with no search or filter. */}
        {inWindow.length > 0 || period.loading ? (
          <PeriodFigures loading={period.loading} skeleton={<ExpenseRowsCard />}>
            <Filtered key={`${range}-${win.month}`} data={data} today={today} here={here} />
          </PeriodFigures>
        ) : null}
      </div>
    </CategoryLooksProvider>
  );
}

function Filtered({ data, today, here }: { data: ExpensesView; today: IsoDate; here: string }) {
  const { fmt, m } = useI18n();
  const o = m.overview;
  const { window: win, categories } = data;
  const [query, setQuery] = useState("");
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [paidWith, setPaidWith] = useState<PaidWith | null>(null);
  const inWindow = data.transactions.filter((t) => t.date >= win.current.start && t.date <= win.current.end);
  const needle = query.trim().toLowerCase();
  const shown = inWindow.filter(
    (t) => (!needle || t.name.toLowerCase().includes(needle)) && (!categoryId || t.categoryId === categoryId) && (!paidWith || t.paidWith === paidWith),
  );
  const total = shown.reduce((sum, t) => sum + t.amountPence, 0);
  // Categories with spending first, largest first, as the board orders them; then the rest by name.
  const spent = new Map<string, number>();
  for (const t of inWindow) spent.set(t.categoryId, (spent.get(t.categoryId) ?? 0) + t.amountPence);
  const ordered = categories.filter((c) => spent.has(c.id)).toSorted((a, b) => (spent.get(b.id) ?? 0) - (spent.get(a.id) ?? 0));

  return (
    <>
      <SearchField label={o.search} value={query} onChange={setQuery} />
      <div role="group" aria-label={o.filters} className="-mx-4 -my-1 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none]">
        <CategoryPill name={o.allChip} colour="brand" selected={categoryId === null && paidWith === null} onClick={() => (setCategoryId(null), setPaidWith(null))} />
        {ordered.map((c) => (
          <CategoryPill key={c.id} name={c.name} colour="brand" selected={categoryId === c.id} onClick={() => setCategoryId((v) => (v === c.id ? null : c.id))} />
        ))}
        <CategoryPill name={m.cash.card} colour="brand" selected={paidWith === "card"} onClick={() => setPaidWith((v) => (v === "card" ? null : "card"))} />
        <CategoryPill name={m.cash.cashChoice} colour="brand" selected={paidWith === "cash"} onClick={() => setPaidWith((v) => (v === "cash" ? null : "cash"))} />
      </div>
      <p role="status" className="-mt-1 text-caption text-muted">
        {o.count(shown.length)} · {fmt.money(total)}
      </p>
      <section aria-label={o.transactions}>
        <ListCard>
          {shown.length === 0 ? (
            <EmptyState icon="search" title={o.noMatchTitle} body={o.noMatchBody} />
          ) : (
            <TransactionList txns={shown} dayTotals={totalsByDay(shown)} today={today} returnTo={here} />
          )}
        </ListCard>
      </section>
    </>
  );
}
