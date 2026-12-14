import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { Suspense } from "react";
import { ScreenHeader, Skeleton } from "@/components/ui";
import { TripsContent } from "./TripsContent";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.trips.title) };
}

export default async function Page() {
  const { m } = await getServerI18n();
  return (
    <div className="mx-auto flex w-full max-w-phone flex-col gap-4 px-4 py-4 md:py-8">
      <ScreenHeader kind="back" centred title={m.trips.title} closeLabel={m.trips.expenses} closeHref="/expenses" />
      <Suspense fallback={<Skeleton shape="card" />}>
        <TripsContent />
      </Suspense>
    </div>
  );
}
