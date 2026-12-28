import type { Metadata } from "next";
import { Suspense } from "react";
import { getServerI18n } from "@/i18n/server";
import { DatesLoading } from "@/components/settingsLoading";
import { loadBudgetDates } from "@/lib/data/payday";
import { createClient } from "@/lib/supabase/server";
import { getToday } from "@/lib/today";
import { BudgetDates } from "./BudgetDates";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.prefs.budgetDates) };
}

/** The pay settings and stored budgets are request-time. */
async function Content() {
  const today = await getToday(); // request-time first: creating the client reads the clock
  const [{ pay, stored, allHolidays }, { currency }] = await Promise.all([loadBudgetDates(await createClient()), getServerI18n()]);
  return <BudgetDates today={today} pay={pay} holidays={allHolidays} stored={stored} currency={currency} />;
}

/** I6 · Budget dates. */
export default function Page() {
  return (
    <div className="mx-auto w-full max-w-phone px-4 pt-5 pb-10">
      <Suspense fallback={<DatesLoading />}>
        <Content />
      </Suspense>
    </div>
  );
}
