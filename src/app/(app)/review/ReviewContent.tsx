import { getServerI18n } from "@/i18n/server";
import { redirect } from "next/navigation";
import { EmptyState, ScreenHeader } from "@/components/ds";
import { ReviewOutcomeView, ReviewQuestion } from "@/components/ReviewScreens";
import { loadReview, loadReviewOutcome } from "@/lib/data/review";
import { createClient, getUserId } from "@/lib/supabase/server";
import { getToday } from "@/lib/today";
import { recordLeftoverAction, undoLeftoverAction } from "./actions";

type Props = { searchParams: Promise<{ done?: string | string[]; choice?: string | string[] }> };

/**
 * The period-end review. The oldest ended budget still waiting: the question (D9). Otherwise the last
 * review: right after choosing, the green line and Undo (D9c, ?done=1); coming back later, the quiet
 * row (D9r). Nothing reviewed yet: an empty state.
 */
export async function ReviewContent({ searchParams }: Props) {
  if (!(await getUserId())) redirect("/login");
  const [supabase, today, i18n, { done, choice }] = await Promise.all([createClient(), getToday(), getServerI18n(), searchParams]);
  const review = await loadReview(supabase, today, i18n);
  if (review) {
    return (
      <ReviewQuestion
        periodId={review.periodId}
        period={review.period}
        resultPence={review.overspendPence > 0 ? -review.overspendPence : review.breakdown.totalPence}
        spentPence={review.spentPence}
        poolPence={review.poolPence}
        categories={review.categories}
        figures={review.figures}
        funds={review.funds}
        suggestions={review.suggestions}
        record={recordLeftoverAction.bind(null, review.periodId)}
        initialChoice={choice === "split" ? "split" : undefined}
        sources={review.breakdown.sources}
        freed={review.freedByPayment}
      />
    );
  }
  const outcome = await loadReviewOutcome(supabase, today);
  if (outcome) {
    return <ReviewOutcomeView outcome={outcome} justDone={done === "1"} undo={undoLeftoverAction.bind(null, outcome.periodId)} />;
  }
  const r = i18n.m.review;
  return (
    <div className="flex flex-col gap-4">
      <ScreenHeader kind="back" backHref="/budget" title={r.screenTitle} />
      <section className="rounded-lg bg-card px-4 py-1 shadow-card">
        <EmptyState icon="calendar" title={r.nothingTitle} body={r.nothingBody} action={{ label: r.backToBudget, href: "/budget" }} />
      </section>
    </div>
  );
}
