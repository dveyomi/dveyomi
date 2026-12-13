import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui";
import { WithdrawalForm } from "@/components/WithdrawalForm";
import { loadWithdrawal } from "@/lib/data/cash";
import { createClient, getUserId } from "@/lib/supabase/server";
import { getToday } from "@/lib/today";
import { isId } from "@/lib/validation/budgetEdit";
import { WithdrawalPage } from "../WithdrawalPage";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.cash.editTitle) };
}

async function EditWithdrawal({ params }: { params: Promise<{ id: string }> }) {
  if (!(await getUserId())) redirect("/login");
  const { id } = await params;
  if (!isId(id)) notFound();
  const [w, today] = await Promise.all([createClient().then((c) => loadWithdrawal(c, id)), getToday()]);
  if (!w) notFound();
  return (
    <WithdrawalForm
      id={w.id}
      used={w.used}
      today={today}
      initial={{ date: w.date, currency: w.currency, localAmount: w.localAmount, homeAmount: w.homeAmount, note: w.note ?? "" }}
    />
  );
}

export default async function Page({ params }: PageProps<"/expenses/cash/[id]">) {
  const { m } = await getServerI18n();
  return (
    <WithdrawalPage title={m.cash.editTitle}>
      <Suspense fallback={<Skeleton shape="card" />}>
        <EditWithdrawal params={params} />
      </Suspense>
    </WithdrawalPage>
  );
}
