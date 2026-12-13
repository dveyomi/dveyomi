import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { Suspense } from "react";
import { ExpensesHeader } from "@/components/ExpensesHeader";
import { Skeleton } from "@/components/ui";
import { ExpensesContent } from "./ExpensesContent";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.overview.title) };
}

export default function Page({ searchParams }: PageProps<"/expenses">) {
  return (
    <div className="mx-auto flex w-full max-w-phone flex-col gap-4 px-4 py-6 md:mx-0 md:max-w-none md:p-8">
      <ExpensesHeader />
      <Suspense fallback={<ExpensesSkeleton />}>
        <ExpensesContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

function ExpensesSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <Skeleton shape="segments" />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:gap-6">
        <div className="flex flex-col gap-4 lg:col-span-2">
          <Skeleton shape="card" />
          <Skeleton shape="card" />
        </div>
        <div className="flex flex-col gap-4">
          <Skeleton shape="card" />
          <Skeleton shape="card" />
        </div>
      </div>
    </div>
  );
}
