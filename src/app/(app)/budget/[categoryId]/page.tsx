import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { Suspense } from "react";
import { CategoryLoading } from "@/components/CategoryLoading";
import { CategoryContent } from "./CategoryContent";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.budget.categoryTitle) };
}

export default function Page({ params, searchParams }: PageProps<"/budget/[categoryId]">) {
  return (
    <div className="mx-auto w-full max-w-phone px-4 pt-5 pb-10">
      <Suspense fallback={<CategoryLoading />}>
        <CategoryContent params={params} startDelete={searchParams.then((p) => p.delete === "1")} />
      </Suspense>
    </div>
  );
}
