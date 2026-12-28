import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { Suspense } from "react";
import { FundLoading } from "@/components/fundLoading";
import { FundScreen } from "@/components/FundScreen";
import { loadBudgetView } from "@/lib/data/budget";
import { createClient } from "@/lib/supabase/server";
import { getToday } from "@/lib/today";
import { loadFunds } from "../load";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.saving.funds) };
}

/** F3, a fund's own screen. */
export default function Page({ params }: PageProps<"/budget/funds/[fundId]">) {
  return (
    <div className="mx-auto w-full max-w-phone px-4 pt-4">
      <Suspense fallback={<FundLoading />}>
        <Fund params={params} />
      </Suspense>
    </div>
  );
}

async function Fund({ params }: Pick<PageProps<"/budget/funds/[fundId]">, "params">) {
  const { fundId } = await params;
  // The fund and this budget's Left to spend (FA1 and FA2's before → after line), read together.
  const [{ view, today, fund }, budget] = await Promise.all([
    loadFunds(fundId),
    Promise.all([createClient(), getToday()]).then(([supabase, day]) => loadBudgetView(supabase, day)),
  ]);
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
