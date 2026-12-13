"use client";

import { useI18n } from "@/i18n/client";
import { PeriodPicker } from "@/components/ui";
import { shiftYearMonth, type ExpenseRange, type IsoDate, type YearMonth } from "@/lib/calc";
import type { ExpensesView } from "@/lib/data/expenses";

type ExpensesPeriodPickerProps = {
  data: Pick<ExpensesView, "range" | "window" | "currentPeriodMonth">;
  today: IsoDate;
  /** The URL for a range and month (null: the current one). */
  hrefFor: (range: ExpenseRange, month: YearMonth | null) => string;
};

/**
 * The Expenses period control: ‹ title › steps by month or by budget period,
 * and the title offers this and last budget, this and last month.
 */
export function ExpensesPeriodPicker({ data, today, hrefFor }: ExpensesPeriodPickerProps) {
  const { m, fmt } = useI18n();
  const o = m.overview;
  const { range, window: win, currentPeriodMonth } = data;
  const isPeriod = range === "period";
  const unit = isPeriod ? "period" : "month";
  const thisMonth = today.slice(0, 7);
  const lastMonth = shiftYearMonth(thisMonth, -1);
  const lastPeriodMonth = shiftYearMonth(currentPeriodMonth, -1);
  return (
    <PeriodPicker
      title={isPeriod ? fmt.periodRange(win.current.start, win.current.end) : fmt.monthYear(win.month)}
      sheetTitle={o.picker.title}
      prev={{ href: hrefFor(range, shiftYearMonth(win.month, -1)), label: o.previous[unit] }}
      next={{ href: hrefFor(range, shiftYearMonth(win.month, 1)), label: o.next[unit] }}
      options={[
        {
          group: o.picker.budgets,
          items: [
            { label: o.picker.thisBudget, href: hrefFor("period", null), current: isPeriod && win.month === currentPeriodMonth },
            { label: o.picker.lastBudget, href: hrefFor("period", lastPeriodMonth), current: isPeriod && win.month === lastPeriodMonth },
          ],
        },
        {
          group: o.picker.months,
          items: [
            { label: fmt.monthYear(thisMonth), href: hrefFor("month", null), current: !isPeriod && win.month === thisMonth },
            { label: fmt.monthYear(lastMonth), href: hrefFor("month", lastMonth), current: !isPeriod && win.month === lastMonth },
          ],
        },
      ]}
    />
  );
}
