import { getServerI18n } from "@/i18n/server";
import { redirect } from "next/navigation";
import { BudgetOverview } from "@/components/BudgetOverview";
import { loadBudgetView, loadStartsShort } from "@/lib/data/budget";
import { categoriesInUse } from "@/lib/data/budgetEdit";
import { loadCoverablePence } from "@/lib/data/cover";
import { loadSavingView } from "@/lib/data/funds";
import { loadTripBanner } from "@/lib/data/trips";
import { loadDebts } from "@/lib/data/debts";
import { loadUpcoming } from "@/lib/data/recurring";
import { loadReviewStatus } from "@/lib/data/review";
import { createClient, getUserId } from "@/lib/supabase/server";
import { getToday } from "@/lib/today";

type BudgetContentProps = {
  searchParams: Promise<{
    tab?: string | string[];
  }>;
};

/** Renews the current period if due; a user with no budget yet is sent to onboarding. */
export async function BudgetContent({ searchParams }: BudgetContentProps) {
  if (!(await getUserId())) redirect("/login");
  const [supabase, today, { tab }] = await Promise.all([createClient(), getToday(), searchParams]);
  const view = await loadBudgetView(supabase, today);
  const summary = view.summary;
  if (!summary) redirect("/onboarding");
  // After loadBudgetView: it renews the period if due, which can create this period's savings prompt
  // and is the period carried leftovers are read for.
  const [saving, review, upcoming, debts, tripBanner, inUse, startsShort] = await Promise.all([
    loadSavingView(supabase, today),
    loadReviewStatus(supabase, today, await getServerI18n()),
    loadUpcoming(supabase, today),
    loadDebts(supabase),
    loadTripBanner(supabase, today),
    categoriesInUse(supabase, view.period.start),
    loadStartsShort(supabase, view.period.start),
  ]);
  // Only an overspent budget asks what Move money could take from (D10 or D10n).
  const saved = saving.funds.filter((f) => f.kind === "saving").reduce((sum, f) => sum + Math.max(0, f.balancePence), 0);
  const coverablePence = summary.status === "out_of_budget" ? await loadCoverablePence(supabase, today, view, saved) : undefined;
  return (
    <BudgetOverview
      period={view.period}
      summary={summary}
      categories={view.categories}
      saving={saving}
      debts={debts}
      tripBanner={tripBanner}
      today={today}
      tab={tab === "saving" || tab === "debts" ? tab : "spending"}
      review={review}
      upcoming={{ due: upcoming.due, paid: upcoming.paid, hasRules: upcoming.hasRules }}
      inUse={[...inUse]}
      coverablePence={coverablePence}
      startsShort={startsShort}
    />
  );
}
