import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui";
import { WithdrawalPage } from "../WithdrawalPage";
import { NewWithdrawalContent } from "./NewWithdrawalContent";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.cash.newTitle) };
}

export default async function Page() {
  const { m } = await getServerI18n();
  return (
    <WithdrawalPage title={m.cash.newTitle}>
      <Suspense fallback={<Skeleton shape="card" />}>
        <NewWithdrawalContent />
      </Suspense>
    </WithdrawalPage>
  );
}
