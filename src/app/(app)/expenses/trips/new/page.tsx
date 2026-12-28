import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { Suspense } from "react";
import { NewTripLoading } from "@/components/tripsLoading";
import { ScreenHeader } from "@/components/ds";
import { NewTripContent } from "./NewTripContent";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.trips.newTrip) };
}

export default async function Page({ searchParams }: PageProps<"/expenses/trips/new">) {
  const { m } = await getServerI18n();
  return (
    <div className="mx-auto flex w-full max-w-phone flex-col gap-4 px-4 py-4 md:py-8">
      <ScreenHeader kind="close" title={m.trips.newTrip} />
      <Suspense fallback={<NewTripLoading />}>
        <NewTripContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
