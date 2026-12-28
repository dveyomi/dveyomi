import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { Suspense } from "react";
import { EditFundLoading } from "@/components/lookLoading";
import { FundForm } from "@/components/FundForm";
import { freeColour } from "@/components/categoryIcon";
import { savedKey } from "@/lib/savedKey";
import { loadFunds } from "../../load";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.saving.editFund) };
}

export default function Page({ params }: PageProps<"/budget/funds/[fundId]/edit">) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-phone flex-col px-4 pt-5 pb-6">
      <Suspense fallback={<EditFundLoading />}>
        <EditFund params={params} />
      </Suspense>
    </div>
  );
}

async function EditFund({ params }: Pick<PageProps<"/budget/funds/[fundId]/edit">, "params">) {
  const { fundId } = await params;
  const { view, today, fund } = await loadFunds(fundId);
  return <FundForm key={savedKey(fund?.name, fund?.icon, fund?.colour, fund?.targetPence, fund?.targetDate)} fund={fund} suggestedColour={freeColour(view.funds)} today={today} />;
}
