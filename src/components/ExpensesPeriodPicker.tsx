"use client";

import { useI18n } from "@/i18n/client";
import { PeriodPicker } from "@/components/ds";
import { expenseWindow, shiftYearMonth, type ExpenseRange, type IsoDate, type YearMonth } from "@/lib/calc";
import type { ExpensesView } from "@/lib/data/expenses";
import type { PeriodSwitch } from "./usePeriodSwitch";

type ExpensesPeriodPickerProps = {
  data: Pick<ExpensesView, "currentPeriodMonth" | "payContext">;
  period: PeriodSwitch;
  today: IsoDate;
  /** The URL for a range and month (null: the current one). */
  hrefFor: (range: ExpenseRange, month: YearMonth | null) => string;
};

/**
 * The Expenses period row (B1, B5, B7a) on ds PeriodPicker: ‹ and › step by budget or by month (› stops
 * at the one holding today), and the title opens "Show spending for" (B6, B9): this and last budget with
 * their dates, this and last month. A tap names the new period at once, while its figures load.
 */
export function ExpensesPeriodPicker({ data, period, today, hrefFor }: ExpensesPeriodPickerProps) {
  const { m, fmt } = useI18n();
  const o = m.overview;
  const { currentPeriodMonth, payContext } = data;
  const { range, month } = period.shown;
  const isPeriod = range === "period";
  const unit = isPeriod ? "period" : "month";
  const thisMonth = today.slice(0, 7);
  const lastMonth = shiftYearMonth(thisMonth, -1);
  const lastPeriodMonth = shiftYearMonth(currentPeriodMonth, -1);
  const { pay, holidays, stored } = payContext;
  const thisBudget = expenseWindow("period", currentPeriodMonth, pay, holidays, today, stored).current;
  const lastBudget = expenseWindow("period", lastPeriodMonth, pay, holidays, today, stored).current;
  const current = expenseWindow(range, month, pay, holidays, today, stored).current;
  const atLatest = current.end >= today;
  /** Where a link goes: the current period's URL has no month. */
  const to = (r: ExpenseRange, mo: YearMonth, isCurrent = false) => {
    const href = hrefFor(r, isCurrent ? null : mo);
    return { href, go: () => period.go({ range: r, month: mo }, href) };
  };
  return (
    <>
      <span role="status" className="sr-only">
        {period.loading ? m.ds.loading : null}
      </span>
      <PeriodPicker
        title={isPeriod ? fmt.periodRange(current.start, current.end) : fmt.monthYear(month)}
        sheetTitle={o.picker.title}
        prev={{ ...to(range, shiftYearMonth(month, -1)), label: o.previous[unit] }}
        next={{ ...(atLatest ? { href: null } : to(range, shiftYearMonth(month, 1))), label: o.next[unit] }}
        groups={[
          {
            label: o.picker.budgets,
            items: [
              { name: o.picker.thisBudget, detail: fmt.periodRange(thisBudget.start, thisBudget.end), ...to("period", currentPeriodMonth, true), current: isPeriod && month === currentPeriodMonth },
              { name: o.picker.lastBudget, detail: fmt.periodRange(lastBudget.start, lastBudget.end), ...to("period", lastPeriodMonth), current: isPeriod && month === lastPeriodMonth },
            ],
          },
          {
            label: o.picker.months,
            items: [
              { name: fmt.monthYear(thisMonth), detail: o.thisMonth, ...to("month", thisMonth, true), current: !isPeriod && month === thisMonth },
              { name: fmt.monthYear(lastMonth), ...to("month", lastMonth), current: !isPeriod && month === lastMonth },
            ],
          },
        ]}
      />
    </>
  );
}
