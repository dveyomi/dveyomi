import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { Suspense } from "react";
import { FundForm } from "@/components/FundForm";
import { freeColour } from "@/components/categoryIcon";
import { FormPage, Skeleton } from "@/components/ui";
import { loadFunds } from "../../load";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.saving.editFund) };
}

export default async function Page({ params }: PageProps<"/budget/funds/[fundId]/edit">) {
  const { m } = await getServerI18n();
  const { fundId } = await params;
  return (
    <FormPage title={m.saving.editFund} closeHref={`/budget/funds/${fundId}`} closeLabel={m.common.close}>
      <Suspense fallback={<Skeleton shape="card" />}>
        <EditFund fundId={fundId} />
      </Suspense>
    </FormPage>
  );
}

async function EditFund({ fundId }: { fundId: string }) {
  const { view, today, fund } = await loadFunds(fundId);
  return <FundForm fund={fund} suggestedColour={freeColour(view.funds)} today={today} />;
}
