import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { CategoryForm } from "@/components/CategoryForm";
import { categorySeries } from "@/components/categoryIcon";
import { ButtonLink } from "@/components/ui";
import { createClient, getUserId } from "@/lib/supabase/server";
import { isId } from "@/lib/validation/budgetEdit";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.category.editTitle) };
}

/** Edit a category's name, icon, Need or want and colour; its budget is a link to Edit budget. */
export default async function Page({ params }: PageProps<"/budget/[categoryId]/edit">) {
  if (!(await getUserId())) redirect("/login");
  const [{ m }, supabase, { categoryId }] = await Promise.all([getServerI18n(), createClient(), params]);
  if (!isId(categoryId)) notFound();
  const { data, error } = await supabase.from("categories").select("id, name, kind, icon, colour");
  if (error) throw error;
  const category = data.find((c) => c.id === categoryId);
  if (!category) notFound();
  const colour = String(categorySeries(data).get(category.id) ?? 1);
  return (
    <div className="mx-auto flex w-full max-w-phone flex-col gap-4 px-4 py-6 md:p-8">
      <div>
        <ButtonLink href={`/budget/${category.id}`} variant="ghost" icon="chevron-left">
          {category.name}
        </ButtonLink>
      </div>
      <h1 className="text-title font-semibold text-text">{m.category.editTitle}</h1>
      <CategoryForm
        category={{ ...category, kind: category.kind === "need" ? "need" : "want", colour: category.colour ?? colour }}
        suggestedColour={colour}
      />
    </div>
  );
}
