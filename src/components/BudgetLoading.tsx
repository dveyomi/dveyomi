"use client";

import Link from "next/link";
import { useI18n } from "@/i18n/client";
import { ScreenHeader, Skeleton, SkeletonGroup, focusRing } from "@/components/ds";
import { BudgetTabsControl } from "./BudgetOverview";

/**
 * SL2, Budget loading (R109–R111): the real title, tabs, "Left to spend", "Categories" and "Add
 * category"; placeholders in the exact shapes of the status chip, the amount, the bar, the line, the
 * bills row and seven category rows.
 */
export function BudgetLoading() {
  const { m } = useI18n();
  const b = m.budget;
  return (
    <div className="flex flex-col gap-4">
      <ScreenHeader kind="tab" title={b.title} action={<ChipShape />} />
      <BudgetTabsControl value="spending" onChange={() => {}} />
      <SkeletonGroup>
        <div className="flex flex-col gap-4">
          <section className="flex flex-col gap-2.5 rounded-lg bg-card p-4 shadow-card">
            <span className="text-caption text-muted">{b.leftToSpend}</span>
            <Skeleton shape="block" width="w-42" height="h-8.5" radius="field" />
            <Skeleton shape="block" height="h-bar" radius="pill" />
            <Skeleton shape="line" width="w-52" height="h-3.5" />
            <span className="-mx-4 mt-1 border-t border-border-line px-4 pt-4 pb-0.5">
              <Skeleton shape="line" width="w-60" height="h-3.5" />
            </span>
          </section>
          <section className="rounded-lg bg-card px-4 py-1 shadow-card">
            <div className="flex min-h-12 items-center justify-between">
              <h2 className="text-heading font-semibold">{b.categoriesHeading}</h2>
              <Link href="/budget/categories/new" className={`-mr-2 flex min-h-icon-button items-center rounded-pill px-2 text-row font-semibold text-accent-fg ${focusRing}`}>
                {b.addCategory}
              </Link>
            </div>
            {Array.from({ length: 7 }, (_, i) => (
              <div key={i} data-skeleton-row className="min-h-row-tall border-b border-border py-3 last:border-b-0">
                <span className="flex items-center gap-3">
                  <Skeleton shape="circle" height="size-icon-circle" />
                  <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <Skeleton shape="line" width="w-27" height="h-3.5" />
                    <Skeleton shape="line" width="w-17" height="h-3" />
                  </span>
                  <Skeleton shape="line" width="w-16" height="h-3.5" />
                </span>
                {/* The bar starts under the text, past the 40 circle and its 12 gap. */}
                <span className="mt-2 block pl-13">
                  <Skeleton shape="block" height="h-bar-row" radius="pill" />
                </span>
              </div>
            ))}
          </section>
        </div>
      </SkeletonGroup>
    </div>
  );
}

/** The status chip's place: a 36 pill, so the title doesn't move when it arrives. */
function ChipShape() {
  return (
    <SkeletonGroup>
      <Skeleton shape="block" width="w-26" height="h-9" radius="pill" />
    </SkeletonGroup>
  );
}
