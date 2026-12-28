import { KeepFormFacts } from "@/components/KeepFormFacts";
import { loadCashSources } from "@/lib/data/cash";
import { debtOptions, loadDebts } from "@/lib/data/debts";
import { loadCategoryHints, loadExpenseOptions } from "@/lib/data/transactions";
import { listTrips } from "@/lib/data/trips";
import { createClient, getUserId } from "@/lib/supabase/server";
import { getToday } from "@/lib/today";
import type { FormFacts } from "@/lib/formFacts";

/** The categories, trips, funds, cash and debts a form is laid out from, loaded behind the screen (R111). */
export async function FormFactsLoader() {
  const facts = await load().catch(() => null);
  return facts ? <KeepFormFacts facts={facts} /> : null;
}

async function load(): Promise<FormFacts | null> {
  if (!(await getUserId())) return null;
  const [supabase, today] = await Promise.all([createClient(), getToday()]);
  const [{ categories, funds }, trips, cashSources, hints, debts] = await Promise.all([
    loadExpenseOptions(supabase),
    listTrips(supabase),
    loadCashSources(supabase, null),
    loadCategoryHints(supabase, today),
    loadDebts(supabase),
  ]);
  return { today, categories, funds, trips, cashSources, debts: debtOptions(debts), allDebts: [...debts.debts, ...debts.cleared].map(({ payments: _, ...d }) => d), usage: hints.usage };
}
