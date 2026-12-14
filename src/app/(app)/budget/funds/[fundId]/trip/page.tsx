import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { convertFundToTripAction } from "@/app/(app)/expenses/trips/actions";
import { FundToTrip } from "@/components/FundToTrip";
import { FormPage, Skeleton } from "@/components/ui";
import { loadConvertibleTrips } from "@/lib/data/trips";
import { createClient } from "@/lib/supabase/server";
import { loadFunds } from "../../load";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.trips.turnIntoTrip) };
}

/** "Turn into a trip" (board 2e): a saving fund becomes a trip's money, once. */
export default async function Page({ params }: PageProps<"/budget/funds/[fundId]/trip">) {
  const { m } = await getServerI18n();
  const { fundId } = await params;
  return (
    <FormPage title={m.trips.turnIntoTrip} closeHref={`/budget/funds/${fundId}`} closeLabel={m.common.close}>
      <Suspense fallback={<Skeleton shape="card" />}>
        <Convert fundId={fundId} />
      </Suspense>
    </FormPage>
  );
}

async function Convert({ fundId }: { fundId: string }) {
  const { fund } = await loadFunds(fundId);
  if (!fund || fund.kind === "trip") notFound();
  const trips = await loadConvertibleTrips(await createClient());
  return <FundToTrip fund={{ id: fund.id, name: fund.name, balancePence: fund.balancePence }} trips={trips} convert={convertFundToTripAction} />;
}
