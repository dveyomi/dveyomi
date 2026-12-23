"use client";

import { useI18n } from "@/i18n/client";
import { ScreenHeader, Skeleton, SkeletonGroup } from "@/components/ds";

/** A category's screen while it loads: Back is real; the name, card and rows are placeholders in their shapes. */
export function CategoryLoading() {
  const { m } = useI18n();
  return (
    <div className="flex flex-col gap-4">
      <ScreenHeader kind="back" backHref="/budget" title={<span className="sr-only">{m.budget.categoryTitle}</span>} />
      <SkeletonGroup>
        <div className="flex flex-col gap-4">
          <section className="flex flex-col gap-2.5 rounded-lg bg-card p-4 shadow-card">
            <div className="flex items-center gap-3">
              <Skeleton shape="circle" height="size-icon-circle-lg" />
              <span className="flex flex-col gap-2">
                <Skeleton shape="line" width="w-22" height="h-3" />
                <Skeleton shape="block" width="w-30" height="h-8.5" radius="field" />
              </span>
            </div>
            <Skeleton shape="block" height="h-bar" radius="pill" />
            <Skeleton shape="line" width="w-56" height="h-3" />
          </section>
          <section className="rounded-lg bg-card px-4 py-1 shadow-card">
            <div className="flex min-h-12 items-center">
              <Skeleton shape="line" width="w-20" height="h-4" />
            </div>
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} className="flex h-row items-center gap-3 border-b border-border last:border-b-0">
                <Skeleton shape="circle" height="size-icon-circle" />
                <span className="flex flex-1 flex-col gap-1.5">
                  <Skeleton shape="line" width="w-28" height="h-3.5" />
                  <Skeleton shape="line" width="w-10" height="h-3" />
                </span>
                <span className="flex flex-col items-end gap-1.5">
                  <Skeleton shape="line" width="w-12" height="h-3.5" />
                  <Skeleton shape="line" width="w-16" height="h-3" />
                </span>
              </div>
            ))}
          </section>
        </div>
      </SkeletonGroup>
    </div>
  );
}
