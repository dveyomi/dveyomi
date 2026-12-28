import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { Suspense } from "react";
import { TripsLoading } from "@/components/tripsLoading";
import { ScreenHeader } from "@/components/ds";
import { TripsContent } from "./TripsContent";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.trips.title) };
}

/** Trips (H1-1, H1-2, H4-9): a round Back to Expenses and the title centred, then the list. */
export default async function Page() {
  const { m } = await getServerI18n();
  return (
    <div className="mx-auto flex w-full max-w-phone flex-col gap-3 px-4 pt-4 pb-10 md:py-8">
      <ScreenHeader kind="back" title={m.trips.title} backHref="/expenses" />
      <Suspense fallback={<TripsLoading />}>
        <TripsContent />
      </Suspense>
    </div>
  );
}
