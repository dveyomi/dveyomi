"use client";

import { useI18n } from "@/i18n/client";
import { Card, ScreenHeader, SegmentedControl, Skeleton, SkeletonGroup } from "@/components/ds";

/**
 * SL3, a trip loading (R109–R111): Back and the Summary / Expenses tabs are real; the trip's name stands in
 * as a line until its row arrives, then the spending card, the two small cards and a list card in their shapes.
 */
export function TripLoading() {
  const { m } = useI18n();
  const t_ = m.trips;
  return (
    <div className="flex flex-col gap-4">
      <ScreenHeader kind="trip" title={<Skeleton shape="line" width="w-27" height="h-4" />} backHref="/expenses/trips" />
      <SegmentedControl
        size="screen"
        label={t_.viewLabel}
        options={[
          { value: "summary", label: t_.summaryTab },
          { value: "expenses", label: t_.expenses },
        ]}
        value="summary"
        onChange={() => {}}
      />
      <SkeletonGroup>
        <div className="flex flex-col gap-4">
          <div data-skeleton-card>
            <Card layout="flex flex-col gap-3">
              <Skeleton shape="line" width="w-37.5" height="h-3" />
              <Skeleton shape="block" width="w-1/2" height="h-8.5" radius="field" />
              <Skeleton shape="block" height="h-1.5" radius="pill" />
              <Skeleton shape="line" width="w-2/3" height="h-3" />
            </Card>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {[0, 1].map((i) => (
              <div key={i} data-skeleton-card>
                <Card layout="flex flex-col gap-2.5">
                  <Skeleton shape="circle" height="size-7" />
                  <Skeleton shape="line" width="w-2/3" height="h-3" />
                  <Skeleton shape="line" width="w-5/6" height="h-3" />
                </Card>
              </div>
            ))}
          </div>
          <div data-skeleton-card>
            <Card layout="flex flex-col gap-3">
              <Skeleton shape="line" width="w-1/3" height="h-3" />
              {[0, 1, 2].map((i) => (
                <div key={i} data-skeleton-row className="flex justify-between gap-6">
                  <Skeleton shape="line" width="w-1/2" height="h-3" />
                  <Skeleton shape="line" width="w-1/5" height="h-3" />
                </div>
              ))}
            </Card>
          </div>
        </div>
      </SkeletonGroup>
    </div>
  );
}
