import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { Suspense } from "react";
import { NewDebtLoading } from "@/components/lookLoading";
import { DebtForm } from "@/components/DebtForm";
import { freeColour } from "@/components/categoryIcon";
import { FreshAfterSave } from "@/components/FreshAfterSave";
import { loadDebtPage } from "../load";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.debts.newDebt) };
}

/** New debt: icon, name, colour, what is left, monthly payment and date (board 14e). */
export default async function Page() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-phone flex-col px-4 pt-5 pb-6">
      <Suspense fallback={<NewDebtLoading />}>
        <NewDebt />
      </Suspense>
    </div>
  );
}

async function NewDebt() {
  const { all, today, rules } = await loadDebtPage();
  return (
    <FreshAfterSave>
      <DebtForm debt={null} suggestedColour={freeColour(all)} today={today} rules={rules} />
    </FreshAfterSave>
  );
}
