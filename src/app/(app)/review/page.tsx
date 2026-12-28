import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { Suspense } from "react";
import { ReviewLoading } from "@/components/budgetMoneyLoading";
import { ReviewContent } from "./ReviewContent";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.review.metaTitle) };
}

/** The period-end review (D9): a focused screen (no phone nav), with Back to the budget. While it loads: ReviewLoading (R111). */
export default function Page({ searchParams }: PageProps<"/review">) {
  return (
    <div className="mx-auto w-full max-w-phone px-4 pt-5 pb-24">
      <Suspense fallback={<ReviewLoading />}>
        <ReviewContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
