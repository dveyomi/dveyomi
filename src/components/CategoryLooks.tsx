"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { IconName, Series } from "@/components/ds";
import { categoryIcon, categorySeries } from "./categoryIcon";
import type { Kind } from "@/lib/validation/budgetEdit";

type Look = { icon: IconName; series: Series };
const Looks = createContext<Map<string, Look> | null>(null);

type CategoryInfo = {
  id: string;
  name: string;
  kind: Kind;
  colour?: string | null;
  icon?: string | null;
};

/** Gives expense rows inside it each category's icon and colour. */
export function CategoryLooksProvider({
  categories,
  children,
}: {
  categories: CategoryInfo[];
  children: ReactNode;
}) {
  const looks = useMemo(() => {
    const series = categorySeries(
      categories.map((c) => ({
        id: c.id,
        name: c.name,
        colour: c.colour ?? null,
      })),
    );
    return new Map(
      categories.map((c) => [
        c.id,
        {
          icon: categoryIcon({
            icon: c.icon ?? null,
            kind: c.kind,
            name: c.name,
          }),
          series: series.get(c.id) ?? "other",
        },
      ]),
    );
  }, [categories]);
  return <Looks.Provider value={looks}>{children}</Looks.Provider>;
}

/** A category's icon and colour, when a CategoryLooksProvider is above. */
export function useCategoryLook(categoryId: string): Look | null {
  return useContext(Looks)?.get(categoryId) ?? null;
}
