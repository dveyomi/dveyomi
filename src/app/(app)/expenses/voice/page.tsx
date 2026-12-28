import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { VoiceLoading } from "@/components/VoiceLoading";
import { FreshAfterSave } from "@/components/FreshAfterSave";
import { VoiceEntry } from "@/components/VoiceEntry";
import { loadCashSources } from "@/lib/data/cash";
import { loadCategoryHints, loadExpenseOptions } from "@/lib/data/transactions";
import { listTrips } from "@/lib/data/trips";
import { budgetPeriodContaining } from "@/lib/calc";
import { loadPayContext } from "@/lib/data/payday";
import { createClient, getUserId } from "@/lib/supabase/server";
import { voiceEnabled } from "@/lib/voice/claude";
import { getToday } from "@/lib/today";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.voice.title) };
}

/** Add by voice (C11–C17, CT11–CT14): say or type several purchases, check them, save them all. */
export default function Page() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-phone flex-col px-4 pt-5">
      <Suspense fallback={<VoiceLoading />}>
        <Voice />
      </Suspense>
    </div>
  );
}

async function Voice() {
  if (!(await getUserId())) redirect("/login");
  const supabase = await createClient();
  const [{ categories }, cash, today, trips, paydays] = await Promise.all([
    loadExpenseOptions(supabase),
    loadCashSources(supabase, null),
    getToday(),
    listTrips(supabase),
    loadPayContext(supabase),
  ]);
  const cashSources = Object.fromEntries(Object.entries(cash).filter(([, sources]) => sources.some((s) => s.leftLocal > 0)));
  const period = budgetPeriodContaining(today, paydays);
  const { usage } = await loadCategoryHints(supabase, today);
  return (
    <FreshAfterSave>
      <VoiceEntry categories={categories} cashSources={cashSources} trips={trips} enabled={voiceEnabled()} today={today} period={period} usage={usage} />
    </FreshAfterSave>
  );
}
