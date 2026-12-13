import { notFound, redirect } from "next/navigation";
import { loadSavingView } from "@/lib/data/funds";
import { createClient, getUserId } from "@/lib/supabase/server";
import { getToday } from "@/lib/today";

/** The user's funds and today; with `fundId`, that fund (404 for another user's or an unknown one). */
export async function loadFunds(fundId?: string) {
  if (!(await getUserId())) redirect("/login");
  const [supabase, today] = await Promise.all([createClient(), getToday()]);
  const view = await loadSavingView(supabase, today);
  const fund = fundId === undefined ? null : (view.funds.find((f) => f.id === fundId) ?? notFound());
  return { view, today, fund };
}
