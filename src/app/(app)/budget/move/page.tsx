import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { MoveLoading } from "@/components/budgetMoneyLoading";
import { MoveToFunds, type MoveRow } from "@/components/MoveToFunds";
import { tripPotsToFill } from "@/components/tripPots";
import { categorySeries, fundIcon } from "@/components/categoryIcon";
import { flagFor } from "@/lib/calc";
import { loadSavingView } from "@/lib/data/funds";
import { listTrips } from "@/lib/data/trips";
import { createClient, getUserId } from "@/lib/supabase/server";
import { getToday } from "@/lib/today";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.saving.moveToFunds) };
}

type PageProps = { searchParams: Promise<{ period?: string | string[] }> };

/** F6 Move money into funds, from Saving's Move (`?period=` picks which waiting savings). While it loads: MoveLoading (R111). */
export default function Page({ searchParams }: PageProps) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-phone flex-col px-4 pt-5">
      <Suspense fallback={<MoveLoading />}>
        <MoveContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function MoveContent({ searchParams }: PageProps) {
  if (!(await getUserId())) redirect("/login");
  const [supabase, today, { period }, { m }] = await Promise.all([createClient(), getToday(), searchParams, getServerI18n()]);
  const [view, trips] = await Promise.all([loadSavingView(supabase, today), listTrips(supabase)]);
  const prompt = view.waiting.find((w) => w.periodId === period) ?? view.waiting[0];
  // Nothing waiting (moved already, or a stale link): back to Saving.
  if (!prompt) redirect("/budget?tab=saving");
  const saving = view.funds.filter((f) => f.kind === "saving");
  const colours = categorySeries(saving);
  // A coming trip's pot takes savings (F6's "Japan trip").
  const pots = tripPotsToFill(trips, today);
  const rows: MoveRow[] = [
    ...saving.map((f) => ({ id: f.id, name: f.name, icon: fundIcon(f), colour: colours.get(f.id) ?? 1 })),
    ...pots.map((t) => ({ id: t.fundId!, name: m.saving.tripPot(t.name), flag: t.flag ?? flagFor(t.name) ?? undefined })),
  ];
  if (rows.length === 0) redirect("/budget?tab=saving");
  return <MoveToFunds prompt={prompt} rows={rows} />;
}
