"use client";

import { usePathname, useRouter } from "next/navigation";
import { Suspense } from "react";
import { useI18n } from "@/i18n/client";
import { Button, Card, IconButton, ListCard, PickerGroup, ScreenHeader, SegmentedControl, Skeleton, SkeletonForm } from "@/components/ds";
import { formFacts } from "@/lib/formFacts";
import { openedRow, type OpenedRow } from "@/lib/openedRow";
import { AmountLoading, NameLoading, PillsLoading, RowLoading } from "./formLoading";
import { NewRecurringPayment } from "./NewRecurringPayment";

/** Recurring payments (E1) while it loads: the title, + and tabs are real; the totals and rows are shapes (R109). */
export function RecurringLoading() {
  const { m } = useI18n();
  const u = m.recurring.upcoming;
  return (
    <div className="flex flex-col gap-4">
      <ScreenHeader kind="back" backHref="/expenses" title={m.recurring.title} action={<IconButton icon="plus" tone="brand" label={m.recurring.addLabel} href="/expenses/recurring/new" />} />
      <SkeletonForm>
        <SegmentedControl
          size="screen"
          label={u.view}
          options={[
            { value: "upcoming" as const, label: u.tabs.upcoming },
            { value: "all" as const, label: u.tabs.all },
          ]}
          value="upcoming"
          onChange={() => {}}
        />
        <Card>
          <div className="flex flex-col gap-2.5">
            <Skeleton shape="line" width="w-56" height="h-3" />
            <span className="flex gap-6">
              <Skeleton shape="block" width="w-28" height="h-8.5" radius="field" />
              <Skeleton shape="block" width="w-28" height="h-8.5" radius="field" />
            </span>
          </div>
        </Card>
        <ListCard startsWith="row">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} data-skeleton-row className="flex h-row items-center gap-3 border-b border-border last:border-b-0">
              <Skeleton shape="circle" height="size-icon-circle" />
              <span className="flex flex-1 flex-col gap-1.5">
                <Skeleton shape="line" width="w-28" height="h-3.5" />
                <Skeleton shape="line" width="w-20" height="h-3" />
              </span>
              <Skeleton shape="line" width="w-12" height="h-3.5" />
            </div>
          ))}
        </ListCard>
      </SkeletonForm>
    </div>
  );
}

/** A recurring payment (E7) while it loads: what its row showed at once, shapes for the rest (R111). */
export function PaymentLoading() {
  return (
    <Suspense fallback={<PaymentShapes row={null} />}>
      <OpenedPayment />
    </Suspense>
  );
}

function OpenedPayment() {
  return <PaymentShapes row={openedRow(usePathname())} />;
}

function PaymentShapes({ row }: { row: OpenedRow | null }) {
  const { m, fmt } = useI18n();
  const f = m.recurring.form;
  const often = row?.frequency;
  return (
    <div className="flex flex-1 flex-col gap-4">
      <ScreenHeader kind="back" backHref="/expenses/recurring" title={f.detailTitle} />
      <SkeletonForm>
        <AmountLoading size="detail" value={row?.pence !== undefined ? fmt.money(row.pence) : undefined} caption={often ? m.recurring.upcoming.groups[often] : undefined} />
        <NameLoading size="full" label={f.name} value={row?.name} />
        <ListCard startsWith="row">
          <RowLoading look="grouped" icon="repeat" label={f.howOften} value={often ? m.repeat.frequency[often] : undefined} />
          <RowLoading look="grouped" icon="calendar" label={f.nextPayment} value={row?.dateLabel} />
          <RowLoading look="grouped" icon="tag" label={f.category} />
          <RowLoading look="grouped" icon="credit-card" label={f.paidFrom} />
          <RowLoading look="grouped" icon="pound" label={f.paysOffDebt} />
        </ListCard>
        <div className="mt-auto flex gap-2.5 pt-4">
          <Button size="bottom" variant="danger" disabled>
            {f.delete}
          </Button>
          <Button size="bottom" variant="primary" className="flex-1" disabled>
            {f.save}
          </Button>
        </div>
      </SkeletonForm>
    </div>
  );
}

/** New recurring payment (E8) while it loads: the form itself, not ready to use yet (R111). */
export function NewPaymentLoading() {
  const { m } = useI18n();
  const known = formFacts();
  const f = m.recurring.form;
  const router = useRouter();
  return (
    <div className="flex flex-1 flex-col gap-4">
      <ScreenHeader kind="close" title={f.newTitle} onClose={() => router.push("/expenses/recurring")} />
      <SkeletonForm>{known ? <NewRecurringPayment {...known} loading /> : <NewPaymentShapes />}</SkeletonForm>
    </div>
  );
}

/** Before the frame has loaded what the form is laid out from. */
function NewPaymentShapes() {
  const { m, fmt } = useI18n();
  const f = m.recurring.form;
  return (
    <>
        <AmountLoading size="form" placeholder={fmt.money(0)} caption={f.tapToChange} />
        <NameLoading label={f.name} placeholder={f.namePlaceholder} />
        <PillsLoading label={f.category} last={{ name: f.more, icon: "more" }} />
        <PickerGroup>
          <RowLoading look="joined" icon="calendar" label={f.nextPayment} />
          <RowLoading look="joined" icon="repeat" label={f.howOften} value={m.recurring.upcoming.groups.monthly} />
        </PickerGroup>
        <RowLoading icon="savings" label={f.paidFrom} />
        <p className="-mt-1 px-1 text-caption text-muted">{f.explain}</p>
        <div className="mt-auto pt-4">
          <Button size="bottom" variant="primary" disabled>
            {f.add}
          </Button>
        </div>
    </>
  );
}
