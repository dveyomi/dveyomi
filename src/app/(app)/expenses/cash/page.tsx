import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { Suspense } from "react";
import { ButtonLink, Skeleton } from "@/components/ui";
import { CashContent } from "./CashContent";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.cash.title) };
}

export default async function Page() {
  const { m } = await getServerI18n();
  return (
    <div className="mx-auto flex w-full max-w-phone flex-col gap-4 px-4 py-6 md:mx-0 md:max-w-xl md:p-8">
      <div className="flex flex-col items-start gap-2">
        <ButtonLink href="/expenses" variant="ghost" icon="chevron-left">
          {m.cash.expenses}
        </ButtonLink>
        <div className="flex w-full flex-wrap items-center justify-between gap-3">
          <h1 className="text-title font-semibold text-text">{m.cash.title}</h1>
          <ButtonLink href="/expenses/cash/new" variant="primary" icon="plus">
            {m.cash.takeOut}
          </ButtonLink>
        </div>
      </div>
      <Suspense fallback={<Skeleton shape="card" />}>
        <CashContent />
      </Suspense>
    </div>
  );
}
