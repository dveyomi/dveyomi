import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { Suspense } from "react";
import { ImportLoading } from "@/components/settingsLoading";
import { ImportContent } from "./ImportContent";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.importer.screenTitle) };
}

/** C16 Import from a file. While it loads: ImportLoading (R111). */
export default function Page() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-phone flex-col px-4 pt-5">
      <Suspense fallback={<ImportLoading />}>
        <ImportContent />
      </Suspense>
    </div>
  );
}
