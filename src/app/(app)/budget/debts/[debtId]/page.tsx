import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { Suspense } from "react";
import { DebtScreen } from "@/components/DebtScreen";
import { loadDebtPage } from "../load";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.debts.heading) };
}

/** G3, a debt's own screen. */
export default async function Page({ params }: PageProps<"/budget/debts/[debtId]">) {
  const { debtId } = await params;
  return (
    <div className="mx-auto w-full max-w-phone px-4 pt-4">
      <Suspense fallback={null}>
        <Debt debtId={debtId} />
      </Suspense>
    </div>
  );
}

async function Debt({ debtId }: { debtId: string }) {
  const { today, debt, debtCategoryId } = await loadDebtPage(debtId);
  return <DebtScreen debt={debt!} today={today} debtCategoryId={debtCategoryId} />;
}
