import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { FundToTripLoading } from "@/components/fundLoading";
import { convertFundToTripAction } from "@/app/(app)/expenses/trips/actions";
import { FundToTrip } from "@/components/FundToTrip";
import { loadConvertibleTrips } from "@/lib/data/trips";
import { createClient } from "@/lib/supabase/server";
import { loadFunds } from "../../load";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.trips.turnIntoTrip) };
}

/** "Turn into a trip" (board 2e): a saving fund becomes a trip's money, once. */
export default function Page({ params }: PageProps<"/budget/funds/[fundId]/trip">) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-phone flex-col px-4 pt-5 pb-6">
      <Suspense fallback={<FundToTripLoading />}>
        <Convert params={params} />
      </Suspense>
    </div>
  );
}

async function Convert({ params }: Pick<PageProps<"/budget/funds/[fundId]/trip">, "params">) {
  const { fundId } = await params;
  const { fund } = await loadFunds(fundId);
  if (!fund || fund.kind === "trip") notFound();
  const trips = await loadConvertibleTrips(await createClient());
  return <FundToTrip fund={{ id: fund.id, name: fund.name, balancePence: fund.balancePence }} trips={trips} convert={convertFundToTripAction} />;
}
