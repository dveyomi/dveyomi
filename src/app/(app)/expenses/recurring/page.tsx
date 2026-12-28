import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { Suspense } from "react";
import { RecurringLoading } from "@/components/RecurringLoading";
import { RecurringContent } from "./RecurringContent";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.recurring.title) };
}

/** Recurring payments (E1 Upcoming, E2 All with ?tab=all, E5 with none yet). While it loads: RecurringLoading (R111). */
export default function Page({ searchParams }: PageProps<"/expenses/recurring">) {
  return (
    <div className="mx-auto w-full max-w-phone px-4 pt-5 pb-10">
      <Suspense fallback={<RecurringLoading />}>
        <RecurringContent tab={searchParams.then((p) => (p.tab === "all" ? "all" : "upcoming"))} />
      </Suspense>
    </div>
  );
}
