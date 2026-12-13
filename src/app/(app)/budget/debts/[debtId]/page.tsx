import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { Suspense } from "react";
import { DebtScreen } from "@/components/DebtScreen";
import { ButtonLink, Skeleton } from "@/components/ui";
import { loadDebtPage } from "../load";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.debts.heading) };
}

/** A debt's own screen (board 14c). */
export default async function Page({ params }: PageProps<"/budget/debts/[debtId]">) {
  const { m } = await getServerI18n();
  const { debtId } = await params;
  return (
    <div className="mx-auto flex w-full max-w-phone flex-col gap-4 px-4 py-6 md:mx-0 md:max-w-2xl md:p-8">
      <div className="flex">
        <ButtonLink href="/budget?tab=debts" variant="ghost" icon="chevron-left">
          {m.budget.title}
        </ButtonLink>
      </div>
      <Suspense fallback={<Skeleton shape="card" />}>
        <Debt debtId={debtId} />
      </Suspense>
    </div>
  );
}

async function Debt({ debtId }: { debtId: string }) {
  const { m } = await getServerI18n();
  const { today, debt, debtCategoryId } = await loadDebtPage(debtId);
  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <h1 className="truncate text-title font-semibold text-text">{debt!.name}</h1>
        <ButtonLink href={`/budget/debts/${debtId}/edit`} variant="secondary" icon="edit">
          {m.debts.edit}
        </ButtonLink>
      </div>
      <DebtScreen debt={debt!} today={today} debtCategoryId={debtCategoryId} />
    </>
  );
}
