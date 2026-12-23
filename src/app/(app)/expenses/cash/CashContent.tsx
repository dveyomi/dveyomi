import { redirect } from "next/navigation";
import { CashPots } from "@/components/CashPots";
import { loadCashView } from "@/lib/data/cash";
import { loadExpenseOptions } from "@/lib/data/transactions";
import { createClient, getUserId } from "@/lib/supabase/server";
import { getToday } from "@/lib/today";

/** The Cash screen: every currency's pot, newest first. */
export async function CashContent() {
  if (!(await getUserId())) redirect("/login");
  const [supabase, today] = await Promise.all([createClient(), getToday()]);
  const [view, { categories }] = await Promise.all([loadCashView(supabase), loadExpenseOptions(supabase)]);
  return <CashPots pots={view.pots} categories={categories} today={today} />;
}
