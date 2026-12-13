import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { Suspense } from "react";
import { FormPage, Skeleton } from "@/components/ui";
import { NewTripContent } from "./NewTripContent";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.trips.newTrip) };
}

export default async function Page({ searchParams }: PageProps<"/expenses/trips/new">) {
  const { m } = await getServerI18n();
  return (
    <FormPage title={m.trips.newTrip} closeHref="/expenses/trips" closeLabel={m.common.close}>
      <Suspense fallback={<Skeleton shape="card" />}>
        <NewTripContent searchParams={searchParams} />
      </Suspense>
    </FormPage>
  );
}
