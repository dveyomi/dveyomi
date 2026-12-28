import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { Suspense } from "react";
import { ExpenseLoading } from "@/components/ExpenseLoading";
import { EditExpenseContent } from "./EditExpenseContent";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.expenseForm.expenseTitle) };
}

/** View and edit an expense (B10). While it loads: ExpenseLoading (R111). */
export default function Page({ params, searchParams }: PageProps<"/expenses/[id]">) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-phone flex-col px-4 pt-5">
      <Suspense fallback={<ExpenseLoading />}>
        <EditExpenseContent params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
