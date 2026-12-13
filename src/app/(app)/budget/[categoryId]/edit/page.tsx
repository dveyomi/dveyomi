import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { CategoryForm } from "@/components/CategoryForm";
import { categorySeries } from "@/components/categoryIcon";
import { ScreenHeader, Skeleton } from "@/components/ui";
import { loadBudgetView } from "@/lib/data/budget";
import { createClient, getUserId } from "@/lib/supabase/server";
import { getToday } from "@/lib/today";
import { isId } from "@/lib/validation/budgetEdit";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.category.editTitle) };
}

/** Edit a category's name, icon, Need or want and colour; its budget is a row that opens Edit budget. */
export default function Page({
  params,
}: PageProps<"/budget/[categoryId]/edit">) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-phone flex-col gap-4 px-4 py-4 md:min-h-0 md:p-8">
      <Suspense fallback={<Skeleton shape="card" />}>
        <EditCategory params={params} />
      </Suspense>
    </div>
  );
}

async function EditCategory({
  params,
}: Pick<PageProps<"/budget/[categoryId]/edit">, "params">) {
  if (!(await getUserId())) redirect("/login");
  const [{ m }, { categoryId }] = await Promise.all([getServerI18n(), params]);
  if (!isId(categoryId)) notFound();
  const [supabase, today] = await Promise.all([createClient(), getToday()]);
  const [{ data, error }, view] = await Promise.all([
    supabase.from("categories").select("id, name, kind, icon, colour"),
    loadBudgetView(supabase, today),
  ]);
  if (error) throw error;
  const category = data.find((c) => c.id === categoryId);
  if (!category) notFound();
  const colour = String(categorySeries(data).get(category.id) ?? 1);
  const budgetPence =
    view.summary?.categories.find((f) => f.categoryId === category.id)
      ?.allocatedPence ?? null;
  return (
    <>
      <ScreenHeader
        title={m.category.editTitle}
        closeHref={`/budget/${category.id}`}
        closeLabel={m.common.close}
      />
      <CategoryForm
        category={{
          ...category,
          kind: category.kind === "need" ? "need" : "want",
          colour: category.colour ?? colour,
        }}
        suggestedColour={colour}
        budgetPence={budgetPence}
      />
    </>
  );
}
