import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ButtonLink } from "@/components/ui";
import { VoiceEntry } from "@/components/VoiceEntry";
import { loadCashSources } from "@/lib/data/cash";
import { loadExpenseOptions } from "@/lib/data/transactions";
import { createClient, getUserId } from "@/lib/supabase/server";
import { voiceEnabled } from "@/lib/voice/claude";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.voice.title) };
}

/** Add by voice: say or type several purchases, check them, save them all. */
export default async function Page() {
  if (!(await getUserId())) redirect("/login");
  const [{ m }, supabase] = await Promise.all([getServerI18n(), createClient()]);
  const [{ categories }, cash] = await Promise.all([loadExpenseOptions(supabase), loadCashSources(supabase, null)]);
  const cashCurrencies = Object.keys(cash).filter((code) => cash[code].some((s) => s.leftLocal > 0));
  return (
    <div className="mx-auto flex w-full max-w-phone flex-col gap-4 px-4 py-6 md:max-w-xl md:p-8">
      <div>
        <ButtonLink href="/expenses" variant="ghost" icon="chevron-left">
          {m.overview.title}
        </ButtonLink>
      </div>
      <h1 className="text-title font-semibold text-text">{m.voice.title}</h1>
      <VoiceEntry categories={categories} cashCurrencies={cashCurrencies} enabled={voiceEnabled()} />
    </div>
  );
}
