import { redirect } from "next/navigation";
import { AddEntryTabs } from "@/components/AddEntryTabs";
import { ExpenseForm } from "@/components/ExpenseForm";
import { SavingEntry } from "@/components/SavingEntry";
import { loadCashSources } from "@/lib/data/cash";
import { loadCategoryHints, loadExpenseOptions } from "@/lib/data/transactions";
import { listTrips } from "@/lib/data/trips";
import { safeNext } from "@/lib/safeNext";
import { createClient, getUserId } from "@/lib/supabase/server";
import { getToday } from "@/lib/today";
import { newExpenseValues } from "@/lib/validation/expense";
import type { Frequency } from "@/lib/calc";
import { addAnotherExpenseAction, removeExpenseAction, saveExpenseAction } from "../actions";

type Params = { category?: string | string[]; date?: string | string[]; returnTo?: string | string[]; repeat?: string | string[]; name?: string | string[] };
const FREQUENCIES: readonly Frequency[] = ["weekly", "fortnightly", "monthly", "quarterly", "annually"];

/** Add expense: ?category= preselects a category, ?date= a tapped calendar day, ?repeat= starts it recurring, ?returnTo= where to go after. */
export async function NewExpenseContent({ searchParams }: { searchParams: Promise<Params> }) {
  if (!(await getUserId())) redirect("/login");
  const [supabase, today, params] = await Promise.all([createClient(), getToday(), searchParams]);
  const [{ categories, funds }, trips, cashSources, hints] = await Promise.all([
    loadExpenseOptions(supabase),
    listTrips(supabase),
    loadCashSources(supabase, null),
    loadCategoryHints(supabase, today),
  ]);
  const returnTo = safeNext(typeof params.returnTo === "string" ? params.returnTo : null, "/expenses");

  return (
    <AddEntryTabs
      returnTo={returnTo}
      expense={
        <ExpenseForm
          categories={categories}
          funds={funds}
          trips={trips}
          today={today}
          initial={newExpenseValues(params, categories, today)}
          hints={hints}
          initialRepeat={FREQUENCIES.find((f) => f === params.repeat) ?? null}
          returnTo={returnTo}
          cashSources={cashSources}
          save={saveExpenseAction.bind(null, { returnTo })}
          addAnother={addAnotherExpenseAction}
          undo={removeExpenseAction}
          inTabs
        />
      }
      saving={<SavingEntry funds={funds} today={today} returnTo={returnTo} />}
    />
  );
}
