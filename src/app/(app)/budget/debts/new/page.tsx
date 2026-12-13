import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { Suspense } from "react";
import { DebtForm } from "@/components/DebtForm";
import { freeColour } from "@/components/categoryIcon";
import { FormPage, Skeleton } from "@/components/ui";
import { loadDebtPage } from "../load";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.debts.newDebt) };
}

/** New debt: icon, name, colour, what is left, monthly payment and date (board 14e). */
export default async function Page() {
  const { m } = await getServerI18n();
  return (
    <FormPage title={m.debts.newDebt} closeHref="/budget?tab=debts" closeLabel={m.common.close}>
      <Suspense fallback={<Skeleton shape="card" />}>
        <NewDebt />
      </Suspense>
    </FormPage>
  );
}

async function NewDebt() {
  const { all, today } = await loadDebtPage();
  return <DebtForm debt={null} suggestedColour={freeColour(all)} today={today} />;
}
