import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AllExpenses } from "@/components/AllExpenses";
import { Skeleton, SkeletonGroup } from "@/components/ds";
import { isYearMonth } from "@/lib/calc";
import { loadExpensesView } from "@/lib/data/expenses";
import { createClient, getUserId } from "@/lib/supabase/server";
import { getToday } from "@/lib/today";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.overview.allExpenses) };
}

/** Every expense in the month (the budget period, or with ?range=month the calendar month) the Expenses tab was showing. */
export default function Page({ searchParams }: PageProps<"/expenses/all">) {
  return (
    <div className="mx-auto flex w-full max-w-phone flex-col gap-4 px-4 pt-5 pb-10 md:mx-0 md:max-w-none md:p-8">
      <Suspense
        fallback={
          <SkeletonGroup>
            <Skeleton shape="block" height="h-60" radius="lg" />
          </SkeletonGroup>
        }
      >
        <AllExpensesContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function AllExpensesContent({ searchParams }: Pick<PageProps<"/expenses/all">, "searchParams">) {
  if (!(await getUserId())) redirect("/login");
  const [supabase, today, params] = await Promise.all([createClient(), getToday(), searchParams]);
  const range = params.range === "month" ? "month" : "period";
  const month = isYearMonth(params.month) ? params.month : null;
  const data = await loadExpensesView(supabase, today, { range, month });
  return <AllExpenses data={data} today={today} />;
}
