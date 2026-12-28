import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { CoverLoading } from "@/components/budgetMoneyLoading";
import { CoverOverspend } from "@/components/CoverOverspend";
import { categoryIcon, categorySeries } from "@/components/categoryIcon";
import { loadCoverPlan } from "@/lib/data/cover";
import { loadSavingView } from "@/lib/data/funds";
import { createClient, getUserId } from "@/lib/supabase/server";
import { getToday } from "@/lib/today";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.budget.coverTitle) };
}

type PageProps = { searchParams: Promise<{ category?: string | string[] }> };

/**
 * D13 Cover the overspend, from D10's Move money; with `?category=`, D13o Move money into that one
 * category, from its ⋯ menu (D2o). While it loads: CoverLoading (R111).
 */
export default function Page({ searchParams }: PageProps) {
  return (
    <div className="mx-auto w-full max-w-phone px-4 pt-5">
      <Suspense fallback={<CoverLoading />}>
        <CoverContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function CoverContent({ searchParams }: PageProps) {
  if (!(await getUserId())) redirect("/login");
  const [supabase, today, { category }] = await Promise.all([createClient(), getToday(), searchParams]);
  const loaded = await loadCoverPlan(supabase, today);
  if (!loaded) redirect("/onboarding");
  const { view, plan } = loaded;
  const targetId = typeof category === "string" ? category : null;
  const targetFigure = targetId ? view.summary!.categories.find((f) => f.categoryId === targetId && !f.noBudget) : undefined;
  const targetRow = targetId ? view.categories.find((c) => c.id === targetId) : undefined;
  // A category not in this budget has no limit to move money into: back to the budget.
  if (targetId && (!targetFigure || !targetRow)) redirect("/budget");
  // Only a budget with a budgeted category over its amount has anything to cover.
  if (!targetId && plan.over.length === 0) redirect("/budget");
  const saving = await loadSavingView(supabase, today);
  const byId = new Map(view.categories.map((c) => [c.id, c]));
  const tones = categorySeries(view.categories);
  const over = plan.over.map((f) => ({ name: byId.get(f.categoryId)?.name ?? "", overPence: f.overPence }));
  const target =
    targetFigure && targetRow
      ? { id: targetRow.id, name: targetRow.name, overPence: targetFigure.overPence, spentPence: targetFigure.spentPence, allocatedPence: targetFigure.allocatedPence }
      : undefined;
  const categories = plan.sources
    .filter((f) => byId.has(f.categoryId) && f.categoryId !== targetId)
    .map((f) => {
      const c = byId.get(f.categoryId)!;
      return { id: c.id, name: c.name, icon: categoryIcon(c), tone: tones.get(c.id) ?? 1, leftPence: f.leftPence, sparePence: f.freePence };
    });
  const funds = saving.funds
    .filter((f) => f.kind === "saving" && f.balancePence > 0)
    .map(({ id, name, balancePence, icon, colour, kind }) => ({ id, name, balancePence, icon, colour, kind }));
  return <CoverOverspend over={over} categories={categories} funds={funds} target={target} />;
}
