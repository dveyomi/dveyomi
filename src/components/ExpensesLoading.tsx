"use client";

import { useI18n } from "@/i18n/client";
import { Card, SegmentedControl, Skeleton, SkeletonGroup } from "@/components/ds";
import { ExpensesHeader } from "./ExpensesHeader";

/**
 * SL1, Expenses loading (R109–R111): the real title, Trips, the Calendar / Analytics tabs and "Recent";
 * placeholders in the exact shapes of the period pill, the caption, the amount, the bills chip, five weeks
 * of 52 day tiles and the first expense rows.
 */
export function ExpensesLoading({ header = true }: { header?: boolean }) {
  const { m } = useI18n();
  const o = m.overview;
  return (
    <div className="flex flex-col gap-4">
      {header ? <ExpensesHeader /> : null}
      <div className="lg:hidden">
        <SegmentedControl
          size="screen"
          label={o.view}
          options={[
            { value: "calendar", label: o.views.calendar },
            { value: "analytics", label: o.views.analytics },
          ]}
          value="calendar"
          onChange={() => {}}
        />
      </div>
      <SkeletonGroup>
        <div className="flex flex-col gap-4">
          <Card layout="flex flex-col items-center gap-2.5">
            <Skeleton shape="block" width="w-37.5" height="h-icon-button" radius="pill" />
            <CalendarSkeleton />
          </Card>
          <Card padding="sides" layout="pb-1">
            <div className="flex min-h-12 items-center">
              <h2 className="text-heading font-semibold">{o.recent}</h2>
            </div>
            <ExpenseRowsSkeleton />
          </Card>
        </div>
      </SkeletonGroup>
    </div>
  );
}

/** The calendar card under its period row: the caption, the amount, the bills chip and five weeks of days. */
export function CalendarSkeleton() {
  return (
    <div className="flex w-full flex-col items-center gap-2.5">
      <Skeleton shape="line" width="w-27" height="h-3" />
      <Skeleton shape="block" width="w-37.5" height="h-8.5" radius="field" />
      <Skeleton shape="line" width="w-17.5" height="h-3" />
      <div data-skeleton-grid className="grid w-full grid-cols-7 gap-1">
        {Array.from({ length: 35 }, (_, i) => (
          <Skeleton key={i} shape="block" height="h-13" radius="cell" />
        ))}
      </div>
    </div>
  );
}

/** The first rows of a list of expenses or categories. */
function ExpenseRowsSkeleton() {
  return (
    <>
      {Array.from({ length: 3 }, (_, i) => (
        <div key={i} data-skeleton-row className="flex h-row items-center gap-3 border-b border-border last:border-b-0">
          <Skeleton shape="circle" height="size-icon-circle" />
          <span className="flex min-w-0 flex-1 flex-col gap-1.5">
            <Skeleton shape="line" width="w-27" height="h-3.5" />
            <Skeleton shape="line" width="w-17" height="h-3" />
          </span>
          <Skeleton shape="line" width="w-16" height="h-3.5" />
        </div>
      ))}
    </>
  );
}

/** Those rows in a card of their own, while another period loads. */
export function ExpenseRowsCard() {
  return (
    <Card padding="sides" layout="pb-1">
      <ExpenseRowsSkeleton />
    </Card>
  );
}
