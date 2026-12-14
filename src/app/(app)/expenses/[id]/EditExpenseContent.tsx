import { getServerI18n } from "@/i18n/server";
import { notFound, redirect } from "next/navigation";
import { ExpenseForm } from "@/components/ExpenseForm";
import { localToInputText } from "@/lib/cashCurrency";
import { loadCashSources } from "@/lib/data/cash";
import { debtOptions, loadDebts } from "@/lib/data/debts";
import { loadExpenseOptions, loadTransaction } from "@/lib/data/transactions";
import { listTrips } from "@/lib/data/trips";
import { safeNext } from "@/lib/safeNext";
import { createClient, getUserId } from "@/lib/supabase/server";
import { getToday } from "@/lib/today";
import { isId } from "@/lib/validation/budgetEdit";
import { deleteExpenseAction, saveExpenseAction } from "../actions";
import { confirmOccurrenceAction } from "../recurring/actions";

type EditExpenseContentProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ returnTo?: string | string[] }>;
};

/** Edit expense: the user's own expense only (another user's or an unknown id is a 404). A recurring payment asks which payments a new amount applies to; an unchecked one can be marked as checked. */
export async function EditExpenseContent({ params, searchParams }: EditExpenseContentProps) {
  if (!(await getUserId())) redirect("/login");
  const [supabase, today, { id }, query] = await Promise.all([createClient(), getToday(), params, searchParams]);
  const [txn, { categories, funds }, trips, cashSources, debts] = await Promise.all([
    loadTransaction(supabase, id),
    loadExpenseOptions(supabase),
    listTrips(supabase),
    loadCashSources(supabase, isId(id) ? id : null),
    loadDebts(supabase),
  ]);
  if (!txn) notFound();
  const { fmt } = await getServerI18n();
  const returnTo = safeNext(typeof query.returnTo === "string" ? query.returnTo : null, "/expenses");

  return (
    <ExpenseForm
      categories={categories}
      funds={funds}
      debts={debtOptions(debts, { debtId: txn.debtId, amountPence: txn.amountPence })}
      trips={trips}
      today={today}
      initial={{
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
      }}
      cashSources={cashSources}
      returnTo={returnTo}
      save={saveExpenseAction.bind(null, { id: txn.id, returnTo })}
      remove={deleteExpenseAction.bind(null, { id: txn.id, returnTo })}
      recurring={txn.recurringRuleId !== null}
      unchecked={txn.unchecked}
      markChecked={txn.unchecked ? confirmOccurrenceAction.bind(null, txn.id) : undefined}
    />
  );
}
