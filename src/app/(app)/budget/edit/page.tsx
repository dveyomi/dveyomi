import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { Suspense } from "react";
import { PlanLoading } from "@/components/budgetMoneyLoading";
import { EditContent } from "./EditContent";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.budget.editTitle) };
}

/** D8 Set the budget. While it loads: PlanLoading (R111). */
export default function Page({ searchParams }: PageProps<"/budget/edit">) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-phone flex-col px-4 pt-5">
      <Suspense fallback={<PlanLoading />}>
        <EditContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
