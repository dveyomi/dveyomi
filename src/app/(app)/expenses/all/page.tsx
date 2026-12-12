import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AllExpenses } from "@/components/AllExpenses";
import { isYearMonth } from "@/lib/calc";
import { loadExpensesView } from "@/lib/data/expenses";
import { createClient, getUserId } from "@/lib/supabase/server";
import { getToday } from "@/lib/today";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.overview.allExpenses) };
}

/** Every expense in the month (or, with ?range=period, the budget period) the Expenses tab was showing. */
export default async function Page({ searchParams }: PageProps<"/expenses/all">) {
  if (!(await getUserId())) redirect("/login");
  const [{ m }, supabase, today, params] = await Promise.all([getServerI18n(), createClient(), getToday(), searchParams]);
  const range = params.range === "period" ? "period" : "month";
  const month = isYearMonth(params.month) ? params.month : null;
  const data = await loadExpensesView(supabase, today, { range, month });
  return (
    <div className="mx-auto flex w-full max-w-phone flex-col gap-4 px-4 py-6 md:mx-0 md:max-w-none md:p-8">
      <h1 className="text-title font-semibold text-text">{m.overview.allExpenses}</h1>
      <AllExpenses data={data} today={today} />
    </div>
  );
}
