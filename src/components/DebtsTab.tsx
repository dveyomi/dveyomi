"use client";

import { useI18n } from "@/i18n/client";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { deleteDebtAction } from "@/app/(app)/budget/debtActions";
import { Card, ConfirmDialog, EmptyState, Icon, Money, PopoverMenu, seriesFill, seriesInk, seriesTint, type Series } from "@/components/ui";
import { focusRing } from "@/components/ui/focus";
import type { IsoDate } from "@/lib/calc";
import type { DebtView, DebtsView } from "@/lib/data/debts";
import { categorySeries } from "./categoryIcon";
import { AdjustDebtSheet, debtIcon, logPaymentHref } from "./debtParts";

type DebtsTabProps = {
  view: DebtsView;
  /** The user's Debts category, preset when logging a payment; null if they have none. */
  debtCategoryId: string | null;
  /** The app's today (getToday): pay-by dates more than a year from it show their month and year. */
  today: IsoDate;
};

/**
 * The Budget tab's Debts view (boards 14–14f): what is left to pay in total, each debt like a
 * category row with a ⋯ menu, and debts with nothing left under Paid off.
 */
export function DebtsTab({ view, debtCategoryId, today }: DebtsTabProps) {
  const { m, fmt } = useI18n();
  const d = m.debts;
  const router = useRouter();
  const totalId = useId();
  const all = [...view.debts, ...view.cleared];
  const colours = categorySeries(all.map((x) => ({ id: x.id, name: x.name, colour: x.colour })));
  const [adjusting, setAdjusting] = useState<DebtView | null>(null);
  const [deleting, setDeleting] = useState<DebtView | null>(null);
  const [status, setStatus] = useState("");
  const statusRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (status) statusRef.current?.focus();
  }, [status]);

  function done(message: string) {
    setAdjusting(null);
    setDeleting(null);
    setStatus(message);
    router.refresh();
  }

  async function remove(debt: DebtView) {
    const result = await deleteDebtAction(debt.id);
    if (result.error) {
      setDeleting(null);
      setStatus(result.error);
      return;
    }
    done(d.deleted);
  }

  const left = view.debts.reduce((sum, x) => sum + x.leftPence, 0);
  const paid = all.reduce((sum, x) => sum + Math.max(0, x.paidPence), 0);

  return (
    <>
      <div role="status">
        {status ? (
          <p ref={statusRef} tabIndex={-1} className="mb-4 text-body font-semibold text-positive-fg outline-none">
            {status}
          </p>
        ) : null}
      </div>
      <div className="flex flex-col gap-6">
        {all.length > 0 ? (
          <section aria-labelledby={totalId} className="flex flex-col rounded-lg bg-card px-4 pt-3 pb-3.5">
            <h2 id={totalId} className="text-caption text-muted">
              {d.leftToPay}
            </h2>
            <span className="text-total font-bold tracking-tight">
              <Money pence={left} tone="neutral" />
            </span>
            <span className="text-caption text-muted tabular-nums">{d.summary(fmt.moneyTrim(paid), all.length)}</span>
          </section>
        ) : null}

        <section aria-labelledby="debts-heading" className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <h2 id="debts-heading" className="text-heading font-semibold text-text">
              {d.heading}
            </h2>
            <Link
              href="/budget/debts/new"
              className={`-mr-2.5 flex h-11 items-center rounded-pill px-2.5 text-row font-semibold text-accent-fg ${focusRing}`}
            >
              {d.addDebt}
            </Link>
          </div>
          {view.debts.length === 0 ? (
            <Card>
              <EmptyState icon="hand-coins" title={d.emptyTitle} body={d.emptyBody} />
            </Card>
          ) : (
            <ul aria-label={d.heading} className="rounded-md bg-card [&>*+*]:border-t [&>*+*]:border-border">
              {view.debts.map((x) => (
                <li key={x.id} aria-label={x.name} className="flex items-center gap-3 pr-1">
                  <DebtRow debt={x} today={today} series={colours.get(x.id)} />
                  <PopoverMenu
                    label={d.moreFor(x.name)}
                    title={x.name}
                    items={[
                      { label: d.logPayment, icon: "plus", href: logPaymentHref(x.id, debtCategoryId, "/budget?tab=debts") },
                      { label: d.adjustBalance, icon: "gauge", onSelect: () => setAdjusting(x) },
                      { label: d.edit, icon: "edit", href: `/budget/debts/${x.id}/edit` },
                      { label: d.delete, icon: "trash", tone: "danger", onSelect: () => setDeleting(x) },
                    ]}
                  />
                </li>
              ))}
            </ul>
          )}
          {view.debts.length > 0 ? <p className="mx-1 text-caption text-muted">{d.howItWorks}</p> : null}
        </section>

        {view.cleared.length > 0 ? (
          <section aria-labelledby="paid-off-heading" className="flex flex-col gap-2">
            <h3 id="paid-off-heading" className="mx-1 flex justify-between text-micro font-semibold tracking-wide text-muted uppercase">
              <span>{d.paidOff}</span>
              <span className="tabular-nums">{view.cleared.length}</span>
            </h3>
            <ul aria-label={d.paidOff} className="rounded-md bg-card [&>*+*]:border-t [&>*+*]:border-border">
              {view.cleared.map((x) => (
                <li key={x.id} aria-label={x.name} className="flex items-center gap-3 pr-1">
                  <DebtRow debt={x} today={today} series={colours.get(x.id)} />
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>

      {adjusting ? <AdjustDebtSheet debt={adjusting} onClose={() => setAdjusting(null)} onDone={done} /> : null}
      <ConfirmDialog
        open={deleting !== null}
        title={deleting ? d.deleteTitle(deleting.name) : ""}
        body={d.deleteBody}
        confirmLabel={d.deleteConfirm}
        cancelLabel={d.keep}
        tone="danger"
        onConfirm={() => deleting && void remove(deleting)}
        onCancel={() => setDeleting(null)}
      />
    </>
  );
}

/** "by 5 Jan 2027", "£100 a month" or "No date": when the debt ends. */
export function debtWhen(debt: DebtView, today: IsoDate, fmt: ReturnType<typeof useI18n>["fmt"], d: ReturnType<typeof useI18n>["m"]["debts"]): string {
  if (debt.leftPence === 0) return d.paidOff;
  if (debt.payBy) return d.byDate(payByLabel(debt.payBy, today, fmt));
  if (debt.monthlyPence) return d.perMonth(fmt.moneyTrim(debt.monthlyPence));
  return d.noDate;
}

/** "5 Jan" for a date within the next year or so of `today`, else "October 2028". */
export function payByLabel(date: IsoDate, today: IsoDate, fmt: ReturnType<typeof useI18n>["fmt"]): string {
  const months = (Number(date.slice(0, 4)) - Number(today.slice(0, 4))) * 12 + Number(date.slice(5, 7)) - Number(today.slice(5, 7));
  return months <= 12 ? fmt.dayMonth(date) : fmt.monthYear(date.slice(0, 7));
}

/** One debt, shaped like a spending category: tinted icon, name and what is left, a bar, paid so far and when it ends. */
function DebtRow({ debt, today, series }: { debt: DebtView; today: IsoDate; series?: Series }) {
  const { fmt, m } = useI18n();
  const d = m.debts;
  return (
    <Link href={`/budget/debts/${debt.id}`} className={`flex min-w-0 flex-1 items-center gap-3 rounded-md py-3 pl-3.5 text-text ${focusRing}`}>
      <span className={`flex size-10 shrink-0 items-center justify-center rounded-pill ${series ? `${seriesTint(series)} ${seriesInk(series)}` : "bg-card-raised text-muted"}`}>
        <Icon name={debtIcon(debt)} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="flex items-baseline justify-between gap-2">
          <span className="truncate text-row font-semibold">{debt.name}</span>
          <span className="shrink-0 text-row font-semibold tabular-nums">{debt.leftPence === 0 ? d.paidOff : d.left(fmt.money(debt.leftPence))}</span>
        </span>
        <span
          role="progressbar"
          aria-label={d.progress(debt.name)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(debt.percent)}
          className="h-1.5 overflow-hidden rounded-pill bg-track"
        >
          <span className={`block h-full rounded-pill ${series ? seriesFill(series) : "bg-accent"}`} style={{ width: `${debt.percent}%` }} />
        </span>
        <span className="flex justify-between gap-2 text-caption text-muted tabular-nums">
          <span className="truncate">{d.paidOf(fmt.moneyTrim(Math.max(0, debt.paidPence)), fmt.moneyTrim(debt.owedPence))}</span>
          <span className="shrink-0">{debtWhen(debt, today, fmt, d)}</span>
        </span>
      </span>
    </Link>
  );
}
