import type { Metadata } from "next";
import { getServerI18n } from "@/i18n/server";
import { HelpScreen } from "./HelpScreen";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.prefs.help) };
}

/** I5 · Help and feedback. */
export default function Page() {
  return (
    <div className="mx-auto w-full max-w-phone px-4 pt-5 pb-10">
      <HelpScreen />
    </div>
  );
}
