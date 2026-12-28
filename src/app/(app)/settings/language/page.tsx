import type { Metadata } from "next";
import { Suspense } from "react";
import { getServerI18n } from "@/i18n/server";
import { LanguageLoading } from "@/components/settingsLoading";
import { LanguageCurrency } from "./LanguageCurrency";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.prefs.languageCurrency) };
}

/** The saved language and currency come with the request (getServerI18n reads the profile's cookies). */
async function Content() {
  const { locale, currency } = await getServerI18n();
  return <LanguageCurrency language={locale} currency={currency} />;
}

/** I2 · Language and currency. */
export default function Page() {
  return (
    <div className="mx-auto w-full max-w-phone px-4 pt-5 pb-10">
      <Suspense fallback={<LanguageLoading />}>
        <Content />
      </Suspense>
    </div>
  );
}
