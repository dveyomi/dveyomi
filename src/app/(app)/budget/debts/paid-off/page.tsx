import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { Suspense } from "react";
import { PaidOffLoading } from "@/components/fundLoading";
import { PaidOffDebts } from "@/components/PaidOffDebts";
import { loadDebtPage } from "../load";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.debts.paidOff) };
}

/** Paid off, from G1's row: the debts with nothing left, each to its screen. */
export default function Page() {
  return (
    <div className="mx-auto w-full max-w-phone px-4 pt-4">
      <Suspense fallback={<PaidOffLoading />}>
        <PaidOff />
      </Suspense>
    </div>
  );
}

async function PaidOff() {
  const { all, today } = await loadDebtPage();
  return <PaidOffDebts debts={all.filter((d) => d.leftPence === 0)} all={all} today={today} />;
}
