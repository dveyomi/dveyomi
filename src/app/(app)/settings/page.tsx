import type { Metadata } from "next";
import { Suspense } from "react";
import { getServerI18n } from "@/i18n/server";
import { loadSettingsHome } from "@/lib/data/profile";
import { savedTheme } from "@/lib/savedTheme";
import { createClient } from "@/lib/supabase/server";
import { getToday } from "@/lib/today";
import { SettingsHome } from "./SettingsHome";
import { SettingsLoading } from "./SettingsLoading";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.prefs.title) };
}

/** The profile and counts are request-time, so they stream in behind I1's skeleton. */
async function Content() {
  const today = await getToday(); // request-time first: creating the client reads the clock
  const [view, theme] = await Promise.all([loadSettingsHome(await createClient(), today), savedTheme()]);
  return <SettingsHome {...view} theme={theme} zones={Intl.supportedValuesOf("timeZone")} />;
}

/** I1 · Settings. */
export default function Page() {
  return (
    <div className="mx-auto w-full max-w-phone px-4 pt-5 pb-10">
      <Suspense fallback={<SettingsLoading />}>
        <Content />
      </Suspense>
    </div>
  );
}
