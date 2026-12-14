import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { Suspense } from "react";
import { FundForm } from "@/components/FundForm";
import { freeColour } from "@/components/categoryIcon";
import { FormPage, Skeleton } from "@/components/ui";
import { loadFunds } from "../load";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.saving.newFund) };
}

/** New fund: icon, name, colour, target and date (board 13e). */
export default async function Page() {
  const { m } = await getServerI18n();
  return (
    <FormPage title={m.saving.newFund} closeHref="/budget?tab=saving" closeLabel={m.common.close}>
      <Suspense fallback={<Skeleton shape="card" />}>
        <NewFund />
      </Suspense>
    </FormPage>
  );
}

async function NewFund() {
  const { view, today } = await loadFunds();
  return <FundForm fund={null} suggestedColour={freeColour(view.funds)} today={today} />;
}
