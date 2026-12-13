import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { CategoryForm } from "@/components/CategoryForm";
import { freeColour } from "@/components/categoryIcon";
import { FormPage, Skeleton } from "@/components/ui";
import { createClient, getUserId } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.category.newTitle) };
}

/** New category: name, icon, Need or want, colour. Saving opens Edit budget on it. */
export default async function Page() {
  const { m } = await getServerI18n();
  return (
    <FormPage title={m.category.newTitle} closeHref="/budget" closeLabel={m.common.close}>
      <Suspense fallback={<Skeleton shape="card" />}>
        <NewCategory />
      </Suspense>
    </FormPage>
  );
}

async function NewCategory() {
  if (!(await getUserId())) redirect("/login");
  const supabase = await createClient();
  const { data, error } = await supabase.from("categories").select("id, name, colour");
  if (error) throw error;
  return <CategoryForm category={null} suggestedColour={freeColour(data)} />;
}
