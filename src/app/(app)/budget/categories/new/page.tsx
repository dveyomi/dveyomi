import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { NewCategoryLoading } from "@/components/lookLoading";
import { CategoryForm } from "@/components/CategoryForm";
import { freeColour } from "@/components/categoryIcon";
import { createClient, getUserId } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.category.newTitle) };
}

/** New category (D4): name, icon, Need or want, colour and an optional budget. While it loads: NewCategoryLoading (R111). */
export default function Page() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-phone flex-col px-4 pt-5 pb-6">
      <Suspense fallback={<NewCategoryLoading />}>
        <NewCategory />
      </Suspense>
    </div>
  );
}

async function NewCategory() {
  if (!(await getUserId())) redirect("/login");
  const supabase = await createClient();
  const { data, error } = await supabase.from("categories").select("id, name, colour");
  if (error) throw error;
  return <CategoryForm category={null} suggestedColour={freeColour(data)} />;
}
