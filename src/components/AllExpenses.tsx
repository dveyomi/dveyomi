"use client";

import { useI18n } from "@/i18n/client";
import { ButtonLink } from "@/components/ui";
import type { IsoDate } from "@/lib/calc";
import type { ExpensesView } from "@/lib/data/expenses";
import { TransactionsPanel } from "./Analytics";
import { ExpensesPeriodPicker } from "./ExpensesPeriodPicker";
import { expensesHref } from "./ExpensesOverview";

/** Every expense in a month or budget period (§5.6), grouped by day, with search and filters. */
export function AllExpenses({ data, today }: { data: ExpensesView; today: IsoDate }) {
  const { m } = useI18n();
  const { range, window: win, categories } = data;
  const inWindow = data.transactions.filter((t) => t.date >= win.current.start && t.date <= win.current.end);
  const here = expensesHref({ range, month: win.month, path: "/expenses/all" });
  return (
    <div className="flex flex-col gap-4">
      <div>
        <ButtonLink href={expensesHref({ range, month: win.month })} variant="ghost" icon="chevron-left">
          {m.overview.backToExpenses}
        </ButtonLink>
      </div>
      <ExpensesPeriodPicker
        data={data}
        today={today}
        hrefFor={(r, mo) => expensesHref({ range: r, month: mo, path: "/expenses/all" })}
      />
      <TransactionsPanel key={`${range}-${win.month}`} txns={inWindow} categories={categories} today={today} returnTo={here} />
    </div>
  );
}
