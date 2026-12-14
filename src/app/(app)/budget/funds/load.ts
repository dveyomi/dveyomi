import { notFound, redirect } from "next/navigation";
import { loadSavingView } from "@/lib/data/funds";
import { createClient, getUserId } from "@/lib/supabase/server";
import { getToday } from "@/lib/today";
import { categorySeries } from "@/components/categoryIcon";

/** The user's funds and today; with `fundId`, that fund (404 for another user's or an unknown one). */
export async function loadFunds(fundId?: string) {
  if (!(await getUserId())) redirect("/login");
  const [supabase, today] = await Promise.all([createClient(), getToday()]);
  const view = await loadSavingView(supabase, today);
  const found = fundId === undefined ? null : (view.funds.find((f) => f.id === fundId) ?? notFound());
  // The colour the Saving list shows it in, also for a fund with none saved yet.
  const series = found ? categorySeries(view.funds).get(found.id) : undefined;
  const fund = found ? { ...found, colour: found.colour ?? (series ? String(series) : null) } : null;
  return { view, today, fund };
}
