import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { CoverOverspend } from "@/components/CoverOverspend";
import { overBudgetPence } from "@/lib/calc";
import { loadBudgetView } from "@/lib/data/budget";
import { loadSavingView } from "@/lib/data/funds";
import { createClient, getUserId } from "@/lib/supabase/server";
import { getToday } from "@/lib/today";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.budget.coverTitle) };
}

/** D13 Cover the overspend, from D10's Move money. A form: no skeleton (R109). */
export default function Page() {
  return (
    <div className="mx-auto w-full max-w-phone px-4 pt-5">
      <Suspense fallback={null}>
        <CoverContent />
      </Suspense>
    </div>
  );
}

async function CoverContent() {
  if (!(await getUserId())) redirect("/login");
  const [supabase, today] = await Promise.all([createClient(), getToday()]);
  const view = await loadBudgetView(supabase, today);
  if (!view.summary) redirect("/onboarding");
  const overPence = overBudgetPence(view.summary);
  // Only an overspent budget has anything to cover.
  if (overPence <= 0) redirect("/budget");
  const saving = await loadSavingView(supabase, today);
  const names = new Map(view.categories.map((c) => [c.id, c.name]));
  const over = view.summary.categories
    .filter((f) => f.overPence > 0)
    .toSorted((a, b) => b.overPence - a.overPence)
    .map((f) => ({ name: names.get(f.categoryId) ?? "", overPence: f.overPence }));
  const funds = saving.funds
    .filter((f) => f.kind === "saving" && f.balancePence > 0)
    .map(({ id, name, balancePence, icon, colour, kind }) => ({ id, name, balancePence, icon, colour, kind }));
  return <CoverOverspend overPence={overPence} over={over} funds={funds} />;
}
