"use client";

import { useI18n } from "@/i18n/client";
import { PeriodPicker } from "@/components/ds";
import { expenseWindow, shiftYearMonth, type ExpenseRange, type IsoDate, type YearMonth, monthlyOn } from "@/lib/calc";
import type { ExpensesView } from "@/lib/data/expenses";

type ExpensesPeriodPickerProps = {
  data: Pick<ExpensesView, "range" | "window" | "currentPeriodMonth" | "budgetStartDay">;
  today: IsoDate;
  /** The URL for a range and month (null: the current one). */
  hrefFor: (range: ExpenseRange, month: YearMonth | null) => string;
};

/**
 * The Expenses period row (B1, B5, B7a) on ds PeriodPicker: ‹ and › step by budget or by month (› stops
 * at the one holding today), and the title opens "Show spending for" (B6, B9): this and last budget with
 * their dates, this and last month.
 */
export function ExpensesPeriodPicker({ data, today, hrefFor }: ExpensesPeriodPickerProps) {
  const { m, fmt } = useI18n();
  const o = m.overview;
  const { range, window: win, currentPeriodMonth, budgetStartDay } = data;
  const isPeriod = range === "period";
  const unit = isPeriod ? "period" : "month";
  const thisMonth = today.slice(0, 7);
  const lastMonth = shiftYearMonth(thisMonth, -1);
  const lastPeriodMonth = shiftYearMonth(currentPeriodMonth, -1);
  const thisBudget = expenseWindow("period", currentPeriodMonth, monthlyOn(budgetStartDay), [], today).current;
  const lastBudget = expenseWindow("period", lastPeriodMonth, monthlyOn(budgetStartDay), [], today).current;
  const atLatest = win.current.end >= today;
  return (
    <PeriodPicker
      title={isPeriod ? fmt.periodRange(win.current.start, win.current.end) : fmt.monthYear(win.month)}
      sheetTitle={o.picker.title}
      prev={{ href: hrefFor(range, shiftYearMonth(win.month, -1)), label: o.previous[unit] }}
      next={{ href: atLatest ? null : hrefFor(range, shiftYearMonth(win.month, 1)), label: o.next[unit] }}
      groups={[
        {
          label: o.picker.budgets,
          items: [
            { name: o.picker.thisBudget, detail: fmt.periodRange(thisBudget.start, thisBudget.end), href: hrefFor("period", null), current: isPeriod && win.month === currentPeriodMonth },
            { name: o.picker.lastBudget, detail: fmt.periodRange(lastBudget.start, lastBudget.end), href: hrefFor("period", lastPeriodMonth), current: isPeriod && win.month === lastPeriodMonth },
          ],
        },
        {
          label: o.picker.months,
          items: [
            { name: fmt.monthYear(thisMonth), detail: o.thisMonth, href: hrefFor("month", null), current: !isPeriod && win.month === thisMonth },
            { name: fmt.monthYear(lastMonth), href: hrefFor("month", lastMonth), current: !isPeriod && win.month === lastMonth },
          ],
        },
      ]}
    />
  );
}
