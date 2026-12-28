import type { Metadata } from "next";
import { getServerI18n } from "@/i18n/server";
import { PrivacySummary } from "./PrivacySummary";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.prefs.privacy) };
}

/** I4 · Privacy, in short. */
export default function Page() {
  return (
    <div className="mx-auto w-full max-w-phone px-4 pt-5 pb-10">
      <PrivacySummary />
    </div>
  );
}
