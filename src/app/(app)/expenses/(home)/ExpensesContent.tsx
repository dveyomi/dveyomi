import { VoiceSavedToast } from "@/components/VoiceSavedToast";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ExpensesOverview } from "@/components/ExpensesOverview";
import { ANALYTICS_SCOPE_COOKIE } from "@/components/analyticsScope";
import { RecurringSuggestions } from "@/components/RecurringSuggestions";
import { isYearMonth } from "@/lib/calc";
import { loadExpensesView } from "@/lib/data/expenses";
import { hasBudget } from "@/lib/data/onboarding";
import { loadDetections, loadUpcoming } from "@/lib/data/recurring";
import { AbroadPrompt } from "@/components/AbroadPrompt";
import { TripBanner } from "@/components/TripBanner";
import { listTrips, loadTripBanner } from "@/lib/data/trips";
import { createClient, getUserId } from "@/lib/supabase/server";
import { getToday } from "@/lib/today";

type Param = string | string[] | undefined;
type ExpensesContentProps = { searchParams: Promise<{ view?: Param; month?: Param; range?: Param }> };

/**
 * ?view=analytics, ?month=YYYY-MM and ?range=month; anything else falls back
 * to the calendar, this budget (B1). Payments that look recurring are asked about
 * under the tabs (E6). Before setup, calendar months only, with the banner back to setup (A5).
 */
export async function ExpensesContent({ searchParams }: ExpensesContentProps) {
  if (!(await getUserId())) redirect("/login");
  const [supabase, today, params, jar] = await Promise.all([createClient(), getToday(), searchParams, cookies()]);
  // Before setup there are no budgets to show: calendar months only (A5, R118).
  const budget = await hasBudget(supabase);
  const range = !budget || params.range === "month" ? "month" : "period";
  const month = isYearMonth(params.month) ? params.month : null;
  const [data, suggestions, trips, upcoming, banner] = await Promise.all([
    loadExpensesView(supabase, today, { range, month }),
    loadDetections(supabase, today),
    listTrips(supabase),
    loadUpcoming(supabase, today),
    loadTripBanner(supabase, today),
  ]);
  return (
    <>
      {banner ? <TripBanner banner={banner} /> : null}
      <AbroadPrompt txns={data.transactions} trips={trips} today={today} />
      <ExpensesOverview
        data={data}
        today={today}
        initialView={params.view === "analytics" ? "analytics" : "calendar"}
        trips={trips}
        upcoming={upcoming}
        ask={<RecurringSuggestions suggestions={suggestions} />}
        // Analytics opens on Everything unless Budget only was the last choice (B7f).
        initialScope={jar.get(ANALYTICS_SCOPE_COOKIE)?.value === "budget" ? "budget" : "everything"}
        noBudget={!budget}
      />
      <VoiceSavedToast />
    </>
  );
}
