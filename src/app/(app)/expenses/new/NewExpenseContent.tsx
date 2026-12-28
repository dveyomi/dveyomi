import { redirect } from "next/navigation";
import { AddEntryTabs } from "@/components/AddEntryTabs";
import { ExpenseForm } from "@/components/ExpenseForm";
import { FreshAfterSave } from "@/components/FreshAfterSave";
import { SavingEntry } from "@/components/SavingEntry";
import { debtOptions, loadDebts } from "@/lib/data/debts";
import { loadCashSources } from "@/lib/data/cash";
import { loadCategoryHints, loadExpenseOptions } from "@/lib/data/transactions";
import { listTrips } from "@/lib/data/trips";
import { loadUpcoming } from "@/lib/data/recurring";
import { loadBudgetView } from "@/lib/data/budget";
import { safeNext } from "@/lib/safeNext";
import { createClient, getUserId } from "@/lib/supabase/server";
import { getToday } from "@/lib/today";
import { newExpenseValues } from "@/lib/validation/expense";
import type { Frequency } from "@/lib/calc";
import { addAnotherExpenseAction, removeExpenseAction, saveExpenseAction } from "../actions";

type Params = { category?: string | string[]; date?: string | string[]; returnTo?: string | string[]; repeat?: string | string[]; name?: string | string[]; debt?: string | string[]; trip?: string | string[]; entry?: string | string[]; fund?: string | string[] };
/** Which link opened the screen. Next keeps a visited screen alive (cacheComponents), so the same form would
 * reopen with the last visit's values (a + button's today, not the day tapped); a new key gives each link a fresh form. */
export function entryKey(params: Params): string {
  const keys = ["entry", "date", "category", "trip", "fund", "debt", "repeat", "name"] as const;
  return keys.map((k) => `${k}=${[params[k] ?? ""].flat().join(",")}`).join("&");
}
const FREQUENCIES: readonly Frequency[] = ["weekly", "fortnightly", "monthly", "quarterly", "annually"];

/** Add expense: ?category= preselects a category, ?debt= a debt (Log a payment), ?date= a tapped calendar day, ?repeat= starts it recurring, ?trip= puts it in a trip (paid before it), ?entry=saving&fund= opens Saving on that fund (a trip's Set aside, C10b), ?returnTo= where to go after. */
export async function NewExpenseContent({ searchParams }: { searchParams: Promise<Params> }) {
  if (!(await getUserId())) redirect("/login");
  const [supabase, today, params] = await Promise.all([createClient(), getToday(), searchParams]);
  const [{ categories, funds }, trips, cashSources, hints, debts, upcoming, budget] = await Promise.all([
    loadExpenseOptions(supabase),
    listTrips(supabase),
    loadCashSources(supabase, null),
    loadCategoryHints(supabase, today),
    loadDebts(supabase),
    // Payments still to be added: one a manual expense matches is saved as it (C2n, R133).
    loadUpcoming(supabase, today),
    // This budget's Left to spend, for the Saving tab's "Left to spend goes down: £A → £B" (C10s).
    loadBudgetView(supabase, today),
  ]);
  const returnTo = safeNext(typeof params.returnTo === "string" ? params.returnTo : null, "/expenses");

  return (
    <FreshAfterSave>
      <AddEntryTabs
        key={entryKey(params)}
        initial={params.entry === "saving" ? "saving" : "expense"}
        returnTo={returnTo}
        expense={
          <ExpenseForm
            categories={categories}
            funds={funds}
            debts={debtOptions(debts)}
            trips={trips}
            today={today}
            initial={newExpenseValues(params, categories, today, debts.debts, trips)}
            hints={hints}
            initialRepeat={FREQUENCIES.find((f) => f === params.repeat) ?? null}
            returnTo={returnTo}
            cashSources={cashSources}
            save={saveExpenseAction.bind(null, { returnTo })}
            addAnother={addAnotherExpenseAction}
            undo={removeExpenseAction}
            due={[...upcoming.due, ...upcoming.next]}
            inTabs
          />
        }
        saving={<SavingEntry funds={funds} trips={trips} initialFundId={typeof params.fund === "string" ? params.fund : undefined} today={today} returnTo={returnTo} leftToSpendPence={budget.summary?.leftToSpendPence ?? null} />}
      />
    </FreshAfterSave>
  );
}
