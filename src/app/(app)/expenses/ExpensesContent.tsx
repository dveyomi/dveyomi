import { VoiceSavedToast } from "@/components/VoiceSavedToast";
import { redirect } from "next/navigation";
import { ExpensesOverview } from "@/components/ExpensesOverview";
import { RecurringSuggestions } from "@/components/RecurringSuggestions";
import { isYearMonth } from "@/lib/calc";
import { loadExpensesView } from "@/lib/data/expenses";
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
 * under the tabs (E6).
 */
export async function ExpensesContent({ searchParams }: ExpensesContentProps) {
  if (!(await getUserId())) redirect("/login");
  const [supabase, today, params] = await Promise.all([createClient(), getToday(), searchParams]);
  const range = params.range === "month" ? "month" : "period";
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
      />
      <VoiceSavedToast />
    </>
  );
}
