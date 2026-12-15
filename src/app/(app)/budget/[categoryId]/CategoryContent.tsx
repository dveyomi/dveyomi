import { notFound, redirect } from "next/navigation";
import { CategoryScreen } from "@/components/CategoryScreen";
import { loadCategoryView } from "@/lib/data/category";
import { createClient, getUserId } from "@/lib/supabase/server";
import { getToday } from "@/lib/today";

type CategoryContentProps = { params: Promise<{ categoryId: string }>; startDelete?: Promise<boolean> };

/** A category's screen (D3); 404 for an unknown id or another user's category (RLS hides it). */
export async function CategoryContent({ params, startDelete }: CategoryContentProps) {
  if (!(await getUserId())) redirect("/login");
  const [supabase, today, { categoryId }] = await Promise.all([createClient(), getToday(), params]);
  const view = await loadCategoryView(supabase, today, categoryId);
  if (!view) notFound();
  if (!view.summary) redirect("/onboarding");
  return (
    <CategoryScreen
      period={view.period}
      category={view.category}
      categories={view.categories}
      figure={view.figure}
      daysLeft={view.summary.daysLeft}
      transactions={view.transactions}
      inUse={view.inUse}
      today={today}
      startDelete={(await startDelete) ?? false}
    />
  );
}
