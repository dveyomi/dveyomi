import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CategoryForm } from "@/components/CategoryForm";
import { freeColour } from "@/components/categoryIcon";
import { ButtonLink } from "@/components/ui";
import { createClient, getUserId } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.category.newTitle) };
}

/** New category: name, icon, Need or want, colour. Saving opens Edit budget on it. */
export default async function Page() {
  if (!(await getUserId())) redirect("/login");
  const [{ m }, supabase] = await Promise.all([getServerI18n(), createClient()]);
  const { data, error } = await supabase.from("categories").select("id, name, colour");
  if (error) throw error;
  return (
    <div className="mx-auto flex w-full max-w-phone flex-col gap-4 px-4 py-6 md:p-8">
      <div>
        <ButtonLink href="/budget" variant="ghost" icon="chevron-left">
          {m.category.back}
        </ButtonLink>
      </div>
      <h1 className="text-title font-semibold text-text">{m.category.newTitle}</h1>
      <CategoryForm category={null} suggestedColour={freeColour(data)} />
    </div>
  );
}
