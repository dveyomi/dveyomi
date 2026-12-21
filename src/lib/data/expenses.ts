import { isAutomatic } from "./automatic";
import { expenseWindow, periodContaining, type ExpenseRange, type ExpenseWindow, type IsoDate, type Txn, type YearMonth, monthlyOn } from "@/lib/calc";
import type { Kind } from "@/lib/validation/budgetEdit";
import { allRows } from "./paging";
import type { Db } from "./types";

/** An expense as the Expenses tab lists it: the calc fields plus what the rows show. */
export type ExpenseTxn = Txn & {
  name: string;
  categoryName: string;
  categoryKind: Kind;
  /** Set when it was paid from a savings fund ("Travel · from Holiday"). */
  fundName: string | null;
  /** Added by a recurring payment on its due day (R38a): an ordinary expense that reads "Automatic". */
  automatic: boolean;
  paidWith: "card" | "cash";
  /** Paid with cash: the local amount and its currency. */
  cash: { currency: string; amount: number } | null;
};

export type ExpensesView = {
  range: ExpenseRange;
  window: ExpenseWindow;
  /** The month the budget period containing today starts in, for "This budget" / "Last budget". */
  currentPeriodMonth: YearMonth;
  /** The day of the month each budget starts on, to name this and last budget's dates (B6). */
  budgetStartDay: number;
  /** The budget's income when a budget period is shown (Needs and wants, B7a); null for calendar months or no budget. */
  incomePence: number | null;
  /** Expenses from the previous window's start to the current window's end, newest first. */
  transactions: ExpenseTxn[];
  /** The user's categories by name, for the filter. */
  categories: { id: string; name: string; kind: Kind; colour?: string | null; icon?: string | null }[];
};

/**
 * What the Expenses tab shows for calendar month `month` (or, with range
 * "period", the budget period starting in it); null means the one containing
 * `today`. Fund-paid expenses are included: Expenses totals count them (§5.7).
 */
export async function loadExpensesView(
  supabase: Db,
  today: IsoDate,
  { range, month }: { range: ExpenseRange; month: YearMonth | null },
): Promise<ExpensesView> {
  const [profile, categoriesRes] = await Promise.all([
    supabase.from("profiles").select("budget_start_day").single(),
    supabase.from("categories").select("id, name, kind, colour, icon").order("name"),
  ]);
  if (profile.error) throw profile.error;
  if (categoriesRes.error) throw categoriesRes.error;

  const window = expenseWindow(range, month, monthlyOn(profile.data.budget_start_day), [], today);
  const income =
    range === "period"
      ? supabase.from("budget_periods").select("income_pence").eq("start_date", window.current.start).maybeSingle()
      : null;
  const [data, incomeRes] = await Promise.all([
    allRows((count) =>
    supabase
      .from("transactions")
      .select("id, name, amount_pence, date, category_id, fund_id, recurring_rule_id, source, paid_with, cash_currency, cash_amount, categories(name, kind), funds(name)", count)
      .gte("date", window.previous.start)
      .lte("date", window.current.end)
      .order("date", { ascending: false })
      .order("id", { ascending: false }),
    ),
    income,
  ]);

  if (incomeRes?.error) throw incomeRes.error;

  return {
    range,
    window,
    incomePence: incomeRes?.data?.income_pence ?? null,
    currentPeriodMonth: periodContaining(today, monthlyOn(profile.data.budget_start_day), []).start.slice(0, 7),
    budgetStartDay: profile.data.budget_start_day,
    transactions: data.map((t) => ({
      id: t.id,
      name: t.name,
      amountPence: t.amount_pence,
      date: t.date,
      categoryId: t.category_id,
      categoryName: t.categories?.name ?? "",
      categoryKind: (t.categories?.kind ?? "want") as Kind,
      fundId: t.fund_id,
      fundName: t.funds?.name ?? null,
      automatic: isAutomatic(t),
      paidWith: t.paid_with === "cash" ? ("cash" as const) : ("card" as const),
      cash: t.paid_with === "cash" && t.cash_currency && t.cash_amount ? { currency: t.cash_currency, amount: t.cash_amount } : null,
    })),
    categories: categoriesRes.data.map((c) => ({ id: c.id, name: c.name, kind: c.kind as Kind, colour: c.colour, icon: c.icon })),
  };
}
