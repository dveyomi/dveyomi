import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { PaymentLoading } from "@/components/RecurringLoading";
import { RecurringPayment } from "@/components/RecurringPayment";
import { loadPaymentOptions, loadRecurringView } from "@/lib/data/recurring";
import { savedKey } from "@/lib/savedKey";
import { createClient, getUserId } from "@/lib/supabase/server";
import { getToday } from "@/lib/today";
import { isId } from "@/lib/validation/budgetEdit";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.recurring.form.detailTitle) };
}

/** A recurring payment (E7): see and change it, pause it or delete it. While it loads: PaymentLoading (R111). */
export default function Page({ params }: PageProps<"/expenses/recurring/[id]">) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-phone flex-col px-4 pt-5 pb-6">
      <Suspense fallback={<PaymentLoading />}>
        <Payment params={params} />
      </Suspense>
    </div>
  );
}

async function Payment({ params }: Pick<PageProps<"/expenses/recurring/[id]">, "params">) {
  if (!(await getUserId())) redirect("/login");
  const { id } = await params;
  if (!isId(id)) notFound();
  const [supabase, today] = await Promise.all([createClient(), getToday()]);
  const [{ rules }, options] = await Promise.all([loadRecurringView(supabase, today), loadPaymentOptions(supabase)]);
  const payment = rules.find((r) => r.id === id);
  if (!payment) notFound();
  const { nextPence, name, frequency, nextDue, categoryId, fundId, debtId } = payment;
  return <RecurringPayment key={savedKey(nextPence, name, frequency, nextDue, categoryId, fundId, debtId)} payment={payment} {...options} today={today} />;
}
