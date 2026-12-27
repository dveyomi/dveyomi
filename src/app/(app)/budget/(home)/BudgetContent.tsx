import { getServerI18n } from "@/i18n/server";
import { redirect } from "next/navigation";
import { BudgetOverview, NoBudgetOverview } from "@/components/BudgetOverview";
import { loadBudgetHome } from "@/lib/data/budgetHome";
import { loadCoverablePence } from "@/lib/data/cover";
import { cookies } from "next/headers";
import type { SavingTrips } from "@/components/SavingTab";
import { flagFor } from "@/lib/calc";
import { KEPT_FUNDS_COOKIE, keptFunds } from "@/lib/keptFunds";
import { createClient, getUserId } from "@/lib/supabase/server";
import { getToday } from "@/lib/today";

type BudgetContentProps = {
  searchParams: Promise<{
    tab?: string | string[];
  }>;
};

/** Renews the current period if due; with no budget yet, Saving and Debts still open (A6, R118). */
export async function BudgetContent({ searchParams }: BudgetContentProps) {
  if (!(await getUserId())) redirect("/login");
  const [supabase, today, { tab }, i18n, cookieStore] = await Promise.all([createClient(), getToday(), searchParams, getServerI18n(), cookies()]);
  const { view, saving, debts, current } = await loadBudgetHome(supabase, today, i18n);
  const summary = view.summary;
  const tabName = tab === "saving" || tab === "debts" ? tab : "spending";
  if (!summary || !current) return <NoBudgetOverview tab={tabName} saving={saving} debts={debts} today={today} />;
  const { review, upcoming, tripBanner, inUse, startsShort, trips } = current;
  const balances = new Map(saving.funds.map((f) => [f.id, f.balancePence]));
  const savingTrips: SavingTrips = {
    now: tripBanner
      ? {
          id: tripBanner.trip.id,
          name: tripBanner.trip.name,
          flag: tripBanner.trip.flag,
          fundId: tripBanner.trip.fundId,
          leftPence: tripBanner.leftPence,
          spentPence: tripBanner.spentPence,
          perDayPence: tripBanner.perDayPence,
          dayIndex: tripBanner.dayIndex,
          days: tripBanner.days,
        }
      : null,
    // Coming up, soonest first (listTrips is latest first).
    coming: trips
      .filter((t) => t.startDate > today)
      .reverse()
      .map((t) => ({
        id: t.id,
        name: t.name,
        flag: t.flag,
        fundId: t.fundId,
        savedPence: t.fundId ? (balances.get(t.fundId) ?? 0) : 0,
        budgetPence: t.budgetPence,
        startDate: t.startDate,
      })),
  };
  // T1f: the first saving fund named like a place, unless kept as a fund on this browser. Read here, with
  // the page, so the card is there from the first paint and the list never moves under a finger.
  const kept = keptFunds(cookieStore.get(KEPT_FUNDS_COOKIE)?.value);
  const prompt = saving.funds.find((f) => f.kind === "saving" && !kept.has(f.id) && flagFor(f.name) !== null);
  // Only an overspent budget asks what Move money could take from (D10 or D10n).
  const saved = saving.funds.filter((f) => f.kind === "saving").reduce((sum, f) => sum + Math.max(0, f.balancePence), 0);
  const coverablePence = summary.status === "out_of_budget" ? await loadCoverablePence(supabase, today, view, saved) : undefined;
  return (
    <BudgetOverview
      period={view.period}
      summary={summary}
      categories={view.categories}
      saving={saving}
      savingTrips={savingTrips}
      tripPromptFund={prompt ? { id: prompt.id, name: prompt.name } : null}
      debts={debts}
      tripBanner={tripBanner}
      today={today}
      tab={tabName}
      review={review}
      upcoming={{ due: upcoming.due, paid: upcoming.paid, hasRules: upcoming.hasRules }}
      inUse={[...inUse]}
      coverablePence={coverablePence}
      startsShort={startsShort}
    />
  );
}
