import { getServerI18n } from "@/i18n/server";
import { redirect } from "next/navigation";
import { ImportWizard } from "@/components/ImportWizard";
import { RecentImports } from "@/components/RecentImports";
import { EmptyState, ScreenHeader, Tip } from "@/components/ds";
import { todayIn } from "@/lib/calc";
import { listImports } from "@/lib/data/imports";
import { loadCategoryHints, loadExpenseOptions } from "@/lib/data/transactions";
import { createClient, getUserId } from "@/lib/supabase/server";
import { getTimeZone, getToday } from "@/lib/today";

/** C16: the header, then the import (with Recent imports under the file card until a file is chosen). */
export async function ImportContent() {
  if (!(await getUserId())) redirect("/login");
  const [supabase, zone, today] = await Promise.all([createClient(), getTimeZone(), getToday()]);
  const [options, batches, hints] = await Promise.all([loadExpenseOptions(supabase), listImports(supabase), loadCategoryHints(supabase, today)]);
  const { m } = await getServerI18n();
  const w = m.importer;
  const imports = batches.map((b) => ({
    id: b.id,
    filename: b.filename,
    importedOn: todayIn(zone, new Date(b.createdAt)),
    rowCount: b.rowCount,
  }));

  return (
    <>
      <ScreenHeader kind="back" title={w.screenTitle} />
      <div className="flex flex-1 flex-col gap-4 pt-3">
        {options.categories.length === 0 ? (
          <EmptyState size="screen" icon="pie" title={w.needCategoryTitle} body={w.needCategoryBody} action={{ label: w.goToBudget, href: "/budget" }} />
        ) : (
          <ImportWizard categories={options.categories} today={today} lastByName={hints.lastByName}>
            <RecentImports imports={imports} />
            <Tip tone="info">{w.tipDuplicates}</Tip>
          </ImportWizard>
        )}
      </div>
    </>
  );
}
