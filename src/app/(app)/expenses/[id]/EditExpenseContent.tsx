import { getServerI18n } from "@/i18n/server";
import { notFound, redirect } from "next/navigation";
import { ExpenseForm } from "@/components/ExpenseForm";
import { localToInputText } from "@/lib/cashCurrency";
import { loadCashSources } from "@/lib/data/cash";
import { debtOptions, loadDebts } from "@/lib/data/debts";
import { loadCategoryHints, loadExpenseOptions, loadTransaction } from "@/lib/data/transactions";
import { listTrips } from "@/lib/data/trips";
import { safeNext } from "@/lib/safeNext";
import { savedKey } from "@/lib/savedKey";
import { createClient, getUserId } from "@/lib/supabase/server";
import { getToday } from "@/lib/today";
import { isId } from "@/lib/validation/budgetEdit";
import { deleteExpenseAction, saveExpenseAction } from "../actions";

type EditExpenseContentProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ returnTo?: string | string[] }>;
};

/** Edit expense: the user's own expense only (another user's or an unknown id is a 404). A recurring payment asks which payments a new amount applies to; one added on its due day says so (R38a). */
export async function EditExpenseContent({ params, searchParams }: EditExpenseContentProps) {
  if (!(await getUserId())) redirect("/login");
  const [supabase, today, { id }, query] = await Promise.all([createClient(), getToday(), params, searchParams]);
  const [txn, { categories, funds }, trips, cashSources, debts, hints] = await Promise.all([
    loadTransaction(supabase, id),
    loadExpenseOptions(supabase),
    listTrips(supabase),
    loadCashSources(supabase, isId(id) ? id : null),
    loadDebts(supabase),
    // The pills after its own category are the most used (B10).
    loadCategoryHints(supabase, today),
  ]);
  if (!txn) notFound();
  const { fmt } = await getServerI18n();
  const returnTo = safeNext(typeof query.returnTo === "string" ? query.returnTo : null, "/expenses");

  const initial = {
    name: txn.name,
    amountText: fmt.inputText(txn.amountPence),
    date: txn.date,
    categoryId: txn.categoryId,
    fundId: txn.fundId,
    debtId: txn.debtId,
    accountLabel: txn.accountLabel ?? "",
    notes: txn.notes ?? "",
    trip: txn.trip,
    paidWith: txn.paidWith,
    ...(txn.cash ? { cashCurrency: txn.cash.currency, cashText: localToInputText(txn.cash.amount, txn.cash.currency) } : {}),
  };

  return (
    <ExpenseForm
      key={savedKey(txn.id, initial, txn.repeat)}
      categories={categories}
      funds={funds}
      debts={debtOptions(debts, { debtId: txn.debtId, amountPence: txn.amountPence })}
      trips={trips}
      today={today}
      initial={initial}
      cashSources={cashSources}
      hints={hints}
      returnTo={returnTo}
      save={saveExpenseAction.bind(null, { id: txn.id, returnTo })}
      remove={deleteExpenseAction.bind(null, { id: txn.id, returnTo })}
      recurring={txn.recurringRuleId !== null}
      initialRepeat={txn.repeat}
      automatic={txn.automatic}
    />
  );
}
