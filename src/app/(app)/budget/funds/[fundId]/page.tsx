import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { Suspense } from "react";
import { FundScreen } from "@/components/FundScreen";
import { loadBudgetView } from "@/lib/data/budget";
import { createClient } from "@/lib/supabase/server";
import { loadFunds } from "../load";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.saving.funds) };
}

/** F3, a fund's own screen. */
export default async function Page({ params }: PageProps<"/budget/funds/[fundId]">) {
  const { fundId } = await params;
  return (
    <div className="mx-auto w-full max-w-phone px-4 pt-4">
      <Suspense fallback={null}>
        <Fund fundId={fundId} />
      </Suspense>
    </div>
  );
}

async function Fund({ fundId }: { fundId: string }) {
  const { view, today, fund } = await loadFunds(fundId);
  // This budget's Left to spend, for FA1 and FA2's before → after line.
  const budget = await loadBudgetView(await createClient(), today);
  return (
    <FundScreen
      fund={fund!}
      others={view.funds.filter((f) => f.id !== fundId).map((f) => ({ id: f.id, name: f.name }))}
      today={today}
      leftToSpendPence={budget.summary?.leftToSpendPence ?? null}
      perBudgetPence={view.perBudget?.[fundId] ?? null}
    />
  );
}
