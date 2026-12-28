import { notFound, redirect } from "next/navigation";
import { looksLikeDebt } from "@/lib/calc";
import { loadDebts } from "@/lib/data/debts";
import { createClient, getUserId } from "@/lib/supabase/server";
import { getToday } from "@/lib/today";
import { categorySeries } from "@/components/categoryIcon";

/** The user's debts, today and their Debts category; with `debtId`, that debt (404 for another user's or an unknown one). */
export async function loadDebtPage(debtId?: string) {
  if (!(await getUserId())) redirect("/login");
  const [supabase, today] = await Promise.all([createClient(), getToday()]);
  const [view, categories, rulesRes] = await Promise.all([
    loadDebts(supabase),
    supabase.from("categories").select("id, name").order("name"),
    // G5's Recurring payment: those not linked to a debt yet, still running.
    supabase.from("recurring_rules").select("id, name").is("debt_id", null).or(`end_date.is.null,end_date.gte.${today}`).order("name"),
  ]);
  if (categories.error) throw categories.error;
  if (rulesRes.error) throw rulesRes.error;
  const rules = rulesRes.data;
  const all = [...view.debts, ...view.cleared];
  const found = debtId === undefined ? null : (all.find((d) => d.id === debtId) ?? notFound());
  // The colour the Debts list shows it in, also for a debt with none saved yet.
  const series = found ? categorySeries(all).get(found.id) : undefined;
  const debt = found ? { ...found, colour: found.colour ?? (series ? String(series) : null) } : null;
  const debtCategoryId = categories.data.find((c) => looksLikeDebt(c.name))?.id ?? null;
  return { all, today, debt, debtCategoryId, rules };
}
