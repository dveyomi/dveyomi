import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { EditCategoryLoading } from "@/components/lookLoading";
import { CategoryForm } from "@/components/CategoryForm";
import { categorySeries } from "@/components/categoryIcon";
import { loadBudgetView } from "@/lib/data/budget";
import { savedKey } from "@/lib/savedKey";
import { createClient, getUserId } from "@/lib/supabase/server";
import { getToday } from "@/lib/today";
import { isId } from "@/lib/validation/budgetEdit";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.category.editTitle) };
}

/** Edit category (D7): its name, icon, Need or want, colour and Budget each period. While it loads: EditCategoryLoading (R111). */
export default function Page({ params }: PageProps<"/budget/[categoryId]/edit">) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-phone flex-col px-4 pt-5 pb-6">
      <Suspense fallback={<EditCategoryLoading />}>
        <EditCategory params={params} />
      </Suspense>
    </div>
  );
}

async function EditCategory({ params }: Pick<PageProps<"/budget/[categoryId]/edit">, "params">) {
  if (!(await getUserId())) redirect("/login");
  const { categoryId } = await params;
  if (!isId(categoryId)) notFound();
  const [supabase, today] = await Promise.all([createClient(), getToday()]);
  const [{ data, error }, view] = await Promise.all([supabase.from("categories").select("id, name, kind, icon, colour"), loadBudgetView(supabase, today)]);
  if (error) throw error;
  const category = data.find((c) => c.id === categoryId);
  if (!category) notFound();
  const colour = String(categorySeries(data).get(category.id) ?? 1);
  const budgetPence = view.summary?.categories.find((f) => f.categoryId === category.id && !f.noBudget)?.allocatedPence ?? null;
  return (
    <CategoryForm
      key={savedKey(category, budgetPence)}
      category={{ ...category, kind: category.kind === "need" ? "need" : "want", colour: category.colour ?? colour }}
      suggestedColour={colour}
      budgetPence={budgetPence}
    />
  );
}
