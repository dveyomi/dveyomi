"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, type ReactNode } from "react";
import {
  Card,
  EmptyState,
  Icon,
  IconCircle,
  ListCard,
  ListRow,
  Money,
  ProgressBar,
  Toast,
  focusRing,
  type Series,
} from "@/components/ds";
import { useI18n } from "@/i18n/client";
import type { IsoDate } from "@/lib/calc";
import type { DebtView, DebtsView } from "@/lib/data/debts";
import { categorySeries } from "./categoryIcon";
import {
  AdjustDebtSheet,
  DebtMenu,
  DeleteDebtSheet,
  debtIcon,
  type DebtSheet,
} from "./debtParts";

type DebtsTabProps = {
  view: DebtsView;
  /** The user's Debts category, preset when logging a payment; null if they have none. */
  debtCategoryId: string | null;
  /** The app's today (getToday): pay-by dates more than a year from it show their month and year. */
  today: IsoDate;
};

/**
 * G1 the Budget tab's Debts view: Left to pay with an 8 bar; the Debts card with Add debt and each debt
 * in its own icon and colour, a 6 bar and ⋯ (G2); Paid off as a row to its own page; how it works. With
 * no debts, one card with the empty state (G6).
 */
export function DebtsTab({ view, debtCategoryId, today }: DebtsTabProps) {
  const { m, fmt } = useI18n();
  const d = m.debts;
  const router = useRouter();
  const totalId = useId();
  const listId = useId();
  const all = [...view.debts, ...view.cleared];
  const colours = categorySeries(
    all.map((x) => ({ id: x.id, name: x.name, colour: x.colour })),
  );
  const [open, setOpen] = useState<{ sheet: DebtSheet; debt: DebtView } | null>(
    null,
  );
  const [toast, setToast] = useState<{ n: number; message: string } | null>(
    null,
  );

  function done(message: string) {
    setOpen(null);
    setToast((t) => ({ n: (t?.n ?? 0) + 1, message }));
    router.refresh();
  }

  const left = view.debts.reduce((sum, x) => sum + x.leftPence, 0);
  const paid = view.debts.reduce((sum, x) => sum + Math.max(0, x.paidPence), 0);
  const owed = view.debts.reduce((sum, x) => sum + x.owedPence, 0);

  return (
    <>
      <div className="flex flex-col gap-4">
        {view.debts.length > 0 ? (
          <Card labelledBy={totalId}>
            <div className="flex flex-col gap-2.5">
              <h2 id={totalId} className="text-caption text-muted">
                {d.leftToPay}
              </h2>
              <span className="-mt-1.5">
                <Money pence={left} size="card" tone="neutral" remember="debts" />
              </span>
              <p className="-mt-1.5 text-caption text-muted tabular-nums">
                {d.summary(fmt.moneyTrim(paid), view.debts.length)}
              </p>
              <ProgressBar
                valuePercent={owed > 0 ? Math.min(100, (paid / owed) * 100) : 0}
                size="summary"
                remember="debts"
              />
            </div>
          </Card>
        ) : null}

        {view.debts.length === 0 ? (
          <Card>
            <EmptyState
              icon="credit-card"
              title={d.emptyTitle}
              body={d.emptyBody}
              action={{ label: d.addDebt, href: "/budget/debts/new" }}
            />
          </Card>
        ) : (
          <ListCard labelledBy={listId}>
            <div className="flex min-h-12 items-center justify-between">
              <h2 id={listId} className="text-heading font-semibold">
                {d.heading}
              </h2>
              <Link
                href="/budget/debts/new"
                className={`-mr-2 flex min-h-icon-button items-center rounded-pill px-2 text-row font-semibold text-accent-fg ${focusRing}`}
              >
                {d.addDebt}
              </Link>
            </div>
            <div>
              {view.debts.map((x) => (
                <DebtRow
                  key={x.id}
                  debt={x}
                  today={today}
                  colour={colours.get(x.id) ?? 1}
                  trailing={
                    <DebtMenu
                      debt={x}
                      debtCategoryId={debtCategoryId}
                      returnTo="/budget?tab=debts"
                      onOpen={(sheet) => setOpen({ sheet, debt: x })}
                    />
                  }
                />
              ))}
            </div>
          </ListCard>
        )}

        {view.cleared.length > 0 ? (
          <ListCard startsWith="row">
            <Link
              href="/budget/debts/paid-off"
              className={`flex min-h-row items-center gap-3 rounded-md ${focusRing}`}
            >
              <IconCircle icon="check" tone="positive" size="sm" />
              <span className="min-w-0 flex-1 truncate text-row font-medium">
                {d.paidOff}
              </span>
              <span className="text-row text-muted tabular-nums">
                {view.cleared.length}
              </span>
              <span className="text-muted-2">
                <Icon name="chevron-right" size="sm" />
              </span>
            </Link>
          </ListCard>
        ) : null}

        {view.debts.length > 0 ? (
          <p className="mx-1 text-caption text-muted">{d.howItWorks}</p>
        ) : null}
      </div>

      {open?.sheet === "adjust" ? (
        <AdjustDebtSheet
          debt={open.debt}
          onClose={() => setOpen(null)}
          onDone={done}
        />
      ) : null}
      {open?.sheet === "delete" ? (
        <DeleteDebtSheet
          debt={open.debt}
          onClose={() => setOpen(null)}
          onDone={done}
        />
      ) : null}
      {toast ? (
        <Toast
          key={toast.n}
          message={toast.message}
          onClose={() => setToast(null)}
        />
      ) : null}
    </>
  );
}

/** "last one 5 Jan", "£100 a month" or "No date": when the debt ends. */
function debtWhen(
  debt: DebtView,
  today: IsoDate,
  fmt: ReturnType<typeof useI18n>["fmt"],
  d: ReturnType<typeof useI18n>["m"]["debts"],
): string {
  if (debt.leftPence === 0) return d.paidOff;
  if (debt.payBy) return d.lastOne(payByLabel(debt.payBy, today, fmt));
  if (debt.monthlyPence) return d.perMonth(fmt.moneyTrim(debt.monthlyPence));
  return d.noDate;
}

/** "5 Jan" for a date within the next year or so of `today`, else "October 2028". */
function payByLabel(
  date: IsoDate,
  today: IsoDate,
  fmt: ReturnType<typeof useI18n>["fmt"],
): string {
  const months =
    (Number(date.slice(0, 4)) - Number(today.slice(0, 4))) * 12 +
    Number(date.slice(5, 7)) -
    Number(today.slice(5, 7));
  return months <= 12 ? fmt.dayMonth(date) : fmt.monthYear(date.slice(0, 7));
}

/** One debt (G1): its own icon and colour, name and what's left, a 6 bar, what's paid and when it ends. */
export function DebtRow({
  debt,
  today,
  colour,
  trailing,
}: {
  debt: DebtView;
  today: IsoDate;
  colour: Series;
  trailing?: ReactNode;
}) {
  const { fmt, m } = useI18n();
  const d = m.debts;
  return (
    <ListRow
      href={`/budget/debts/${debt.id}`}
      icon={<IconCircle icon={debtIcon(debt)} tone={colour} />}
      title={debt.name}
      strong
      amount={
        debt.leftPence === 0 ? d.paidOff : d.left(fmt.money(debt.leftPence))
      }
      bar={{
        valuePercent: Math.max(0, Math.min(100, debt.percent)),
        size: "row",
        colour,
        remember: `debt-row:${debt.id}`,
      }}
      detail={d.paidOf(
        fmt.moneyTrim(Math.max(0, debt.paidPence)),
        fmt.moneyTrim(debt.owedPence),
      )}
      detailEnd={debtWhen(debt, today, fmt, d)}
      trailing={trailing}
    />
  );
}
