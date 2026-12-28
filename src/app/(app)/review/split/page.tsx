import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { SplitLoading } from "@/components/budgetMoneyLoading";
import { LeftoverSplit } from "@/components/ReviewScreens";
import { loadReview } from "@/lib/data/review";
import { createClient, getUserId } from "@/lib/supabase/server";
import { getToday } from "@/lib/today";
import { splitLeftoverAction } from "../actions";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.review.splitTitle) };
}

/** D9d Split it: the leftover of the budget being reviewed across the next budget and funds. While it loads: SplitLoading (R111). */
export default function Page() {
  return (
    <div className="mx-auto w-full max-w-phone px-4 pt-5">
      <Suspense fallback={<SplitLoading />}>
        <SplitContent />
      </Suspense>
    </div>
  );
}

async function SplitContent() {
  if (!(await getUserId())) redirect("/login");
  const [supabase, today, i18n] = await Promise.all([createClient(), getToday(), getServerI18n()]);
  const review = await loadReview(supabase, today, i18n);
  // Only a leftover can be split; anything else goes back to the review.
  if (!review || review.overspendPence > 0 || review.breakdown.totalPence <= 0) redirect("/review");
  return (
    <LeftoverSplit
      periodId={review.periodId}
      period={review.period}
      totalPence={review.breakdown.totalPence}
      funds={review.funds}
      split={splitLeftoverAction.bind(null, review.periodId)}
    />
  );
}
