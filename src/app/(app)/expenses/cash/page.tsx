import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { Suspense } from "react";
import { IconButton, ScreenHeader, Skeleton, SkeletonGroup } from "@/components/ds";
import { CashContent } from "./CashContent";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.cash.title) };
}

/** The Cash screen (no board draws it; ds pieces, Task 14): Back to Expenses, the title, and + to take out cash. */
export default async function Page() {
  const { m } = await getServerI18n();
  return (
    <div className="mx-auto flex w-full max-w-phone flex-col gap-4 px-4 py-4 md:py-8">
      <ScreenHeader kind="back" backHref="/expenses" title={m.cash.title} action={<IconButton icon="plus" tone="brand" label={m.cash.takeOut} href="/expenses/cash/new" />} />
      <Suspense
        fallback={
          <SkeletonGroup>
            <Skeleton shape="block" height="h-36" radius="lg" />
          </SkeletonGroup>
        }
      >
        <CashContent />
      </Suspense>
    </div>
  );
}
