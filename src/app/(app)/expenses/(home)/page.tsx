import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { Suspense } from "react";
import { ExpensesHeader } from "@/components/ExpensesHeader";
import { ExpensesLoading } from "@/components/ExpensesLoading";
import { ExpensesContent } from "./ExpensesContent";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.overview.title) };
}

export default function Page({ searchParams }: PageProps<"/expenses">) {
  return (
    <div className="mx-auto flex w-full max-w-phone flex-col gap-4 px-4 pt-5 pb-10 md:mx-0 md:max-w-none md:p-8">
      <ExpensesHeader />
      <Suspense fallback={<ExpensesLoading header={false} />}>
        <ExpensesContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
