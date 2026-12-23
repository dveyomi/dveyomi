import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getServerI18n } from "@/i18n/server";
import { hasBudget } from "@/lib/data/onboarding";
import { loadPayContext } from "@/lib/data/payday";
import { createClient, getUserId } from "@/lib/supabase/server";
import { getToday } from "@/lib/today";
import { Setup } from "./Setup";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.setup.title) };
}

export default function Page({ searchParams }: PageProps<"/onboarding">) {
  return (
    <Suspense fallback={null}>
      <Onboarding searchParams={searchParams} />
    </Suspense>
  );
}

/** Setup is only for signed-in users without a budget; anyone with one goes to /budget. */
async function Onboarding({ searchParams }: { searchParams: PageProps<"/onboarding">["searchParams"] }) {
  const userId = await getUserId();
  if (!userId) redirect("/login?next=/onboarding");
  const supabase = await createClient();
  if (await hasBudget(supabase)) redirect("/budget");
  const [{ from }, { pay, holidays }, today, { currency }] = await Promise.all([searchParams, loadPayContext(supabase), getToday(), getServerI18n()]);
  return <Setup today={today} pay={pay} holidays={holidays} currency={currency} later={from === "later"} userId={userId} />;
}
