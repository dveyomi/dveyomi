import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { Suspense } from "react";
import { DebtForm } from "@/components/DebtForm";
import { freeColour } from "@/components/categoryIcon";
import { FormPage, Skeleton } from "@/components/ui";
import { loadDebtPage } from "../../load";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.debts.editDebt) };
}

export default async function Page({ params }: PageProps<"/budget/debts/[debtId]/edit">) {
  const { m } = await getServerI18n();
  const { debtId } = await params;
  return (
    <FormPage title={m.debts.editDebt} closeHref={`/budget/debts/${debtId}`} closeLabel={m.common.close}>
      <Suspense fallback={<Skeleton shape="card" />}>
        <EditDebt debtId={debtId} />
      </Suspense>
    </FormPage>
  );
}

async function EditDebt({ debtId }: { debtId: string }) {
  const { all, today, debt } = await loadDebtPage(debtId);
  return <DebtForm debt={debt} suggestedColour={freeColour(all)} today={today} />;
}
