import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { FreshAfterSave } from "@/components/FreshAfterSave";
import { NewPaymentLoading } from "@/components/RecurringLoading";
import { NewRecurringPayment } from "@/components/NewRecurringPayment";
import { loadPaymentOptions } from "@/lib/data/recurring";
import { loadCategoryHints } from "@/lib/data/transactions";
import { createClient, getUserId } from "@/lib/supabase/server";
import { getToday } from "@/lib/today";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.recurring.form.newTitle) };
}

/** New recurring payment (E8); ?name= comes from a suggestion on the first visit (E5). While it loads: NewPaymentLoading (R111). */
export default function Page({ searchParams }: PageProps<"/expenses/recurring/new">) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-phone flex-col px-4 pt-5 pb-6">
      <Suspense fallback={<NewPaymentLoading />}>
        <NewPayment name={searchParams.then((p) => (typeof p.name === "string" ? p.name.slice(0, 50) : ""))} />
      </Suspense>
    </div>
  );
}

async function NewPayment({ name }: { name: Promise<string> }) {
  if (!(await getUserId())) redirect("/login");
  const [supabase, today, initialName] = await Promise.all([createClient(), getToday(), name]);
  const [options, hints] = await Promise.all([loadPaymentOptions(supabase), loadCategoryHints(supabase, today)]);
  return (
    <FreshAfterSave>
      <NewRecurringPayment key={initialName} {...options} today={today} usage={hints.usage} lastByName={hints.lastByName} initialName={initialName} />
    </FreshAfterSave>
  );
}
