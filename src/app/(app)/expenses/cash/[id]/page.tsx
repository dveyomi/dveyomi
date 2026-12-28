import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { EditWithdrawalLoading } from "@/components/cashLoading";
import { WithdrawalForm } from "@/components/WithdrawalForm";
import { loadWithdrawal } from "@/lib/data/cash";
import { listTripMoney } from "@/lib/data/trips";
import { savedKey } from "@/lib/savedKey";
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
  const supabase = await createClient();
  const [w, today, tripMoney] = await Promise.all([loadWithdrawal(supabase, id), getToday(), listTripMoney(supabase)]);
  if (!w) notFound();
  const initial = { date: w.date, currency: w.currency, localAmount: w.localAmount, homeAmount: w.homeAmount, note: w.note ?? "", fundId: w.fundId };
  return (
    <WithdrawalForm
      key={savedKey(initial)}
      id={w.id}
      used={w.used}
      today={today}
      tripMoney={tripMoney}
      initial={initial}
    />
  );
}

export default async function Page({ params }: PageProps<"/expenses/cash/[id]">) {
  const { m } = await getServerI18n();
  return (
    <WithdrawalPage title={m.cash.editTitle}>
      <Suspense fallback={<EditWithdrawalLoading />}>
        <EditWithdrawal params={params} />
      </Suspense>
    </WithdrawalPage>
  );
}
