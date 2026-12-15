import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { CoverOverspend } from "@/components/CoverOverspend";
import { categoryIcon, categorySeries } from "@/components/categoryIcon";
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
  const figures = view.summary.categories;
  // Only a budget with a category over its limit has anything to cover.
  if (!figures.some((f) => f.overPence > 0)) redirect("/budget");
  const saving = await loadSavingView(supabase, today);
  const byId = new Map(view.categories.map((c) => [c.id, c]));
  const tones = categorySeries(view.categories);
  const over = figures
    .filter((f) => f.overPence > 0)
    .toSorted((a, b) => b.overPence - a.overPence)
    .map((f) => ({ name: byId.get(f.categoryId)?.name ?? "", overPence: f.overPence }));
  const categories = figures
    .filter((f) => !f.noBudget && f.leftPence > 0 && byId.has(f.categoryId))
    .toSorted((a, b) => b.leftPence - a.leftPence)
    .map((f) => {
      const c = byId.get(f.categoryId)!;
      return { id: c.id, name: c.name, icon: categoryIcon(c), tone: tones.get(c.id) ?? 1, leftPence: f.leftPence };
    });
  const funds = saving.funds
    .filter((f) => f.kind === "saving" && f.balancePence > 0)
    .map(({ id, name, balancePence, icon, colour, kind }) => ({ id, name, balancePence, icon, colour, kind }));
  return <CoverOverspend over={over} categories={categories} funds={funds} />;
}
