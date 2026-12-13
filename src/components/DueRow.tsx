"use client";

import { useI18n } from "@/i18n/client";
import type { ReactNode } from "react";
import type { DueItem } from "@/lib/calc";
import { CategoryAvatar, useCategoryLook } from "./CategoryLooks";

/** One recurring payment still to pay: category icon, name, "Due Tue 15 Dec · every month", amount. */
export function DueRow({ item, children }: { item: DueItem; children?: ReactNode }) {
  const { fmt, m } = useI18n();
  const u = m.recurring.upcoming;
  const look = useCategoryLook(item.categoryId);
  return (
    <li className="flex flex-col gap-2 py-2.5">
      <div className="flex min-h-11 items-center gap-3">
        {look ? <CategoryAvatar look={look} /> : null}
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-body font-medium text-text">{item.name}</span>
          <span className="truncate text-caption text-muted">{u.dueLine(fmt.shortDate(item.date), u.every[item.frequency])}</span>
        </div>
        <span className="shrink-0 text-body font-semibold tabular-nums text-text">{fmt.money(item.pence)}</span>
      </div>
      {children}
    </li>
  );
}
