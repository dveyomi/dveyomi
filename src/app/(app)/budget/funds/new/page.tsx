import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { Suspense } from "react";
import { NewFundLoading } from "@/components/lookLoading";
import { FreshAfterSave } from "@/components/FreshAfterSave";
import { FundForm } from "@/components/FundForm";
import { freeColour } from "@/components/categoryIcon";
import { loadFunds } from "../load";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.saving.newFund) };
}

/** New fund: icon, name, colour, target and date (board 13e). */
export default async function Page() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-phone flex-col px-4 pt-5 pb-6">
      <Suspense fallback={<NewFundLoading />}>
        <NewFund />
      </Suspense>
    </div>
  );
}

async function NewFund() {
  const { view, today } = await loadFunds();
  return (
    <FreshAfterSave>
      <FundForm fund={null} suggestedColour={freeColour(view.funds)} today={today} />
    </FreshAfterSave>
  );
}
