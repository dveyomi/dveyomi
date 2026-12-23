import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { Suspense } from "react";
import { BudgetLoading } from "@/components/BudgetLoading";
import { BudgetContent } from "./BudgetContent";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.budget.title) };
}

export default function Page({ searchParams }: PageProps<"/budget">) {
  return (
    <div className="mx-auto w-full max-w-phone px-4 pt-5 pb-10">
      <Suspense fallback={<BudgetLoading />}>
        <BudgetContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
