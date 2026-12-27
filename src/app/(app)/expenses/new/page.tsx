import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { Suspense } from "react";
import { NewExpenseLoading } from "@/components/ExpenseLoading";
import { NewExpenseContent } from "./NewExpenseContent";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.expenseForm.addTitle) };
}

/** Add an expense or a saving (C2–C10, CT2, CT2j). While it loads: NewExpenseLoading (R111). */
export default function Page({ searchParams }: PageProps<"/expenses/new">) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-phone flex-col px-4 pt-5">
      <Suspense fallback={<NewExpenseLoading />}>
        <NewExpenseContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
