import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { CoverOverspend } from "@/components/CoverOverspend";
import { categoryIcon, categorySeries } from "@/components/categoryIcon";
import { coverPlan } from "@/lib/calc/cover";
import { loadBudgetView } from "@/lib/data/budget";
import { loadSavingView } from "@/lib/data/funds";
import { loadBillsDue } from "@/lib/data/recurring";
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
  const [saving, bills, debtRules] = await Promise.all([
    loadSavingView(supabase, today),
    loadBillsDue(supabase, today, view.period.end),
    supabase.from("recurring_rules").select("category_id").not("debt_id", "is", null),
  ]);
  if (debtRules.error) throw debtRules.error;
  const plan = coverPlan(view.summary.categories, bills, new Set(debtRules.data.map((r) => r.category_id)));
  // Only a budget with a budgeted category over its amount has anything to cover.
  if (plan.over.length === 0) redirect("/budget");
  const byId = new Map(view.categories.map((c) => [c.id, c]));
  const tones = categorySeries(view.categories);
  const over = plan.over.map((f) => ({ name: byId.get(f.categoryId)?.name ?? "", overPence: f.overPence }));
  const categories = plan.sources
    .filter((f) => byId.has(f.categoryId))
    .map((f) => {
      const c = byId.get(f.categoryId)!;
      return { id: c.id, name: c.name, icon: categoryIcon(c), tone: tones.get(c.id) ?? 1, leftPence: f.freePence };
    });
  const funds = saving.funds
    .filter((f) => f.kind === "saving" && f.balancePence > 0)
    .map(({ id, name, balancePence, icon, colour, kind }) => ({ id, name, balancePence, icon, colour, kind }));
  return <CoverOverspend over={over} categories={categories} funds={funds} />;
}
