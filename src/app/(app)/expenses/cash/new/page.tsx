import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { Suspense } from "react";
import { NewWithdrawalLoading } from "@/components/cashLoading";
import { WithdrawalPage } from "../WithdrawalPage";
import { NewWithdrawalContent } from "./NewWithdrawalContent";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.cash.newTitle) };
}

export default async function Page({ searchParams }: { searchParams: Promise<{ trip?: string | string[] }> }) {
  const { m } = await getServerI18n();
  return (
    <WithdrawalPage title={m.cash.newTitle}>
      <Suspense fallback={<NewWithdrawalLoading />}>
        <NewWithdrawalContent searchParams={searchParams} />
      </Suspense>
    </WithdrawalPage>
  );
}
