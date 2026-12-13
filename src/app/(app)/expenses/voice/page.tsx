import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui";
import { VoiceEntry } from "@/components/VoiceEntry";
import { loadCashSources } from "@/lib/data/cash";
import { loadExpenseOptions } from "@/lib/data/transactions";
import { createClient, getUserId } from "@/lib/supabase/server";
import { voiceEnabled } from "@/lib/voice/claude";
import { getToday } from "@/lib/today";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.voice.title) };
}

/** Add by voice: say or type several purchases, check them, save them all. */
export default function Page() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-phone flex-col px-4 py-4 md:min-h-0 md:max-w-xl md:p-8">
      <Suspense fallback={<Skeleton shape="card" />}>
        <Voice />
      </Suspense>
    </div>
  );
}

async function Voice() {
  if (!(await getUserId())) redirect("/login");
  const supabase = await createClient();
  const [{ categories }, cash, today] = await Promise.all([loadExpenseOptions(supabase), loadCashSources(supabase, null), getToday()]);
  const cashCurrencies = Object.keys(cash).filter((code) => cash[code].some((s) => s.leftLocal > 0));
  return <VoiceEntry categories={categories} cashCurrencies={cashCurrencies} enabled={voiceEnabled()} today={today} />;
}
