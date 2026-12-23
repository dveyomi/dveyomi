"use client";

import { ListCard, ScreenHeader, Skeleton, SkeletonGroup } from "@/components/ds";
import { useI18n } from "@/i18n/client";

/** I1 while the profile loads: the title is real; each card holds rows of the same height (R109). */
export function SettingsLoading() {
  const { m } = useI18n();
  const row = (i: number) => (
    <div key={i} className="flex min-h-row items-center gap-3 border-b border-border py-2 last:border-b-0">
      <Skeleton shape="circle" height="size-5.5" />
      <div className="flex flex-1 flex-col gap-1.5">
        <Skeleton shape="line" width="w-1/2" height="h-3.5" />
        <Skeleton shape="line" width="w-3/4" height="h-3" />
      </div>
    </div>
  );
  return (
    <div className="flex flex-col gap-4">
      <ScreenHeader kind="tab" title={m.prefs.title} />
      <SkeletonGroup>
        <div className="flex flex-col gap-4">
          {[4, 2, 3].map((n, card) => (
            <ListCard key={card} startsWith="row">
              {Array.from({ length: n }, (_, i) => row(i))}
            </ListCard>
          ))}
        </div>
      </SkeletonGroup>
    </div>
  );
}
