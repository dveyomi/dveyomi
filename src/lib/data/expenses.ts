import { isAutomatic } from "./automatic";
import { expenseWindow, type ExpenseRange, type ExpenseWindow, type IsoDate, type SpendSource, type Txn, type YearMonth } from "@/lib/calc";
import { loadPayContext, type PayContext } from "./payday";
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
  /** Where the money came from (R135): the budget, a trip's own money (named as the trip), or a savings fund. */
  source: SpendSource;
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
  /** The user's paydays and stored budgets, so the period picker can name this and last budget's dates (B6). */
  payContext: PayContext;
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
  const [payContext, categoriesRes] = await Promise.all([
    loadPayContext(supabase),
    supabase.from("categories").select("id, name, kind, colour, icon").order("name"),
  ]);
  if (categoriesRes.error) throw categoriesRes.error;

  const { pay, holidays, stored } = payContext;
  const window = expenseWindow(range, month, pay, holidays, today, stored);
  const income =
    range === "period"
      ? supabase.from("budget_periods").select("income_pence").eq("start_date", window.current.start).maybeSingle()
      : null;
  const [data, incomeRes, tripsRes] = await Promise.all([
    allRows((count) =>
    supabase
      .from("transactions")
      .select("id, name, amount_pence, date, category_id, fund_id, recurring_rule_id, source, paid_with, cash_currency, cash_amount, categories(name, kind), funds(name, kind)", count)
      .gte("date", window.previous.start)
      .lte("date", window.current.end)
      .order("date", { ascending: false })
      .order("id", { ascending: false }),
    ),
    income,
    // A trip's own money is a fund of kind "trip": it reads as the trip (FX4s, B7e).
    supabase.from("trips").select("name, fund_id").not("fund_id", "is", null),
  ]);

  if (incomeRes?.error) throw incomeRes.error;
  if (tripsRes.error) throw tripsRes.error;
  const tripByFund = new Map(tripsRes.data.map((t) => [t.fund_id as string, t.name]));
  const sourceOf = (fundId: string | null, fund: { name: string; kind: string } | null): SpendSource =>
    fundId === null
      ? { kind: "budget" }
      : tripByFund.has(fundId)
        ? { kind: "trip", name: tripByFund.get(fundId)! }
        : { kind: fund?.kind === "trip" ? "trip" : "fund", name: fund?.name ?? "" };

  return {
    range,
    window,
    incomePence: incomeRes?.data?.income_pence ?? null,
    currentPeriodMonth: expenseWindow("period", null, pay, holidays, today, stored).month,
    payContext,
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
      source: sourceOf(t.fund_id, t.funds),
      automatic: isAutomatic(t),
      paidWith: t.paid_with === "cash" ? ("cash" as const) : ("card" as const),
      cash: t.paid_with === "cash" && t.cash_currency && t.cash_amount ? { currency: t.cash_currency, amount: t.cash_amount } : null,
    })),
    categories: categoriesRes.data.map((c) => ({ id: c.id, name: c.name, kind: c.kind as Kind, colour: c.colour, icon: c.icon })),
  };
}
