import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { Suspense } from "react";
import { DebtLoading } from "@/components/fundLoading";
import { DebtScreen } from "@/components/DebtScreen";
import { loadDebtPage } from "../load";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.debts.heading) };
}

/** G3, a debt's own screen. */
export default function Page({ params }: PageProps<"/budget/debts/[debtId]">) {
  return (
    <div className="mx-auto w-full max-w-phone px-4 pt-4">
      <Suspense fallback={<DebtLoading />}>
        <Debt params={params} />
      </Suspense>
    </div>
  );
}

async function Debt({ params }: Pick<PageProps<"/budget/debts/[debtId]">, "params">) {
  const { debtId } = await params;
  const { today, debt, debtCategoryId } = await loadDebtPage(debtId);
  return <DebtScreen debt={debt!} today={today} debtCategoryId={debtCategoryId} />;
}
