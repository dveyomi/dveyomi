import type { Metadata } from "next";
import { Suspense } from "react";
import { getServerI18n } from "@/i18n/server";
import { AccountLoading } from "@/components/settingsLoading";
import { getClaims } from "@/lib/supabase/server";
import { AccountScreen } from "./AccountScreen";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.prefs.account) };
}

/** The verified email from the token claims (request-time). */
async function Content() {
  const claims = await getClaims();
  return <AccountScreen email={typeof claims?.email === "string" ? claims.email : null} />;
}

/** I3 · Account. */
export default function Page() {
  return (
    <div className="mx-auto w-full max-w-phone px-4 pt-5 pb-10">
      <Suspense fallback={<AccountLoading />}>
        <Content />
      </Suspense>
    </div>
  );
}
