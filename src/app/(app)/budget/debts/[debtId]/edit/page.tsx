import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { Suspense } from "react";
import { EditDebtLoading } from "@/components/lookLoading";
import { DebtForm } from "@/components/DebtForm";
import { freeColour } from "@/components/categoryIcon";
import { savedKey } from "@/lib/savedKey";
import { loadDebtPage } from "../../load";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.debts.editDebt) };
}

export default function Page({ params }: PageProps<"/budget/debts/[debtId]/edit">) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-phone flex-col px-4 pt-5 pb-6">
      <Suspense fallback={<EditDebtLoading />}>
        <EditDebt params={params} />
      </Suspense>
    </div>
  );
}

async function EditDebt({ params }: Pick<PageProps<"/budget/debts/[debtId]/edit">, "params">) {
  const { debtId } = await params;
  const { all, today, debt, rules } = await loadDebtPage(debtId);
  return <DebtForm key={savedKey(debt?.name, debt?.icon, debt?.colour, debt?.monthlyPence, debt?.payBy, debt?.ruleIds)} debt={debt} suggestedColour={freeColour(all)} today={today} rules={rules} />;
}
