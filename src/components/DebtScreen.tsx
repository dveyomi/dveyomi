"use client";

import { useI18n } from "@/i18n/client";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { Button, ButtonLink, Icon, Money, seriesFill } from "@/components/ui";
import { payoffMonth, type IsoDate } from "@/lib/calc";
import type { DebtView } from "@/lib/data/debts";
import { parseColour } from "./categoryIcon";
import { AdjustDebtSheet, logPaymentHref } from "./debtParts";
import { payByLabel } from "./DebtsTab";

/**
 * A debt's own screen (board 14c): what is left, progress, when it ends at its monthly payment,
 * Log a payment / Adjust balance, and its payments (Debts expenses picked for it).
 */
export function DebtScreen({ debt, today, debtCategoryId }: { debt: DebtView; today: IsoDate; debtCategoryId: string | null }) {
  const { fmt, m } = useI18n();
  const d = m.debts;
  const router = useRouter();
  const paymentsId = useId();
  const [adjusting, setAdjusting] = useState(false);
  const [status, setStatus] = useState("");
  const series = parseColour(debt.colour) ?? 1;
  const month = payoffMonth(debt.leftPence, debt.monthlyPence, today);

  return (
    <div className="flex flex-col gap-4">
      <p role="status" className="sr-only">
        {status}
      </p>
      <section className="flex flex-col gap-3 rounded-lg bg-card px-4 pt-3 pb-4">
        <div className="flex flex-col">
          <span className="text-caption text-muted">{debt.leftPence === 0 ? d.paidOffOn : d.leftToPay}</span>
          <span className="text-total font-bold tracking-tight">
            <Money pence={debt.leftPence} tone="neutral" />
          </span>
        </div>
        <div className="flex flex-col gap-1.5">
          <span
            role="progressbar"
            aria-label={d.progress(debt.name)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(debt.percent)}
            className="h-2 overflow-hidden rounded-pill bg-track"
          >
            <span className={`block h-full rounded-pill ${seriesFill(series)}`} style={{ width: `${debt.percent}%` }} />
          </span>
          <span className="flex justify-between gap-2 text-caption text-muted tabular-nums">
            <span>{d.paidOf(fmt.moneyTrim(Math.max(0, debt.paidPence)), fmt.moneyTrim(debt.owedPence))}</span>
            <span>{debt.payBy ? d.byDate(payByLabel(debt.payBy, today, fmt)) : debt.monthlyPence ? d.perMonth(fmt.moneyTrim(debt.monthlyPence)) : d.noDate}</span>
          </span>
        </div>
        {month && debt.monthlyPence ? <p className="text-body text-text">{d.plan(fmt.moneyTrim(debt.monthlyPence), fmt.monthYear(month))}</p> : null}
        <div className="grid grid-cols-2 gap-2 pt-1">
          <ButtonLink href={logPaymentHref(debt.id, debtCategoryId, `/budget/debts/${debt.id}`)} variant="primary" fullWidth>
            {d.logPayment}
          </ButtonLink>
          <Button variant="secondary" fullWidth onClick={() => setAdjusting(true)}>
            {d.adjustBalance}
          </Button>
        </div>
      </section>

      <section aria-labelledby={paymentsId} className="flex flex-col rounded-lg bg-card px-4 pt-1.5 pb-2">
        <h2 id={paymentsId} className="flex min-h-11 items-center text-body font-semibold">
          {d.payments}
        </h2>
        {debt.payments.length === 0 ? (
          <p className="pb-2 text-body text-muted">{d.noPayments}</p>
        ) : (
          <ul aria-labelledby={paymentsId} className="[&>*+*]:border-t [&>*+*]:border-border">
            {debt.payments.map((p) => (
              <li key={p.id} className="flex items-center gap-3 py-2.5">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-pill bg-card-raised text-muted">
                  <Icon name="receipt" size="sm" />
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-row font-medium text-text">{p.name}</span>
                  <span className="text-caption text-muted">{d.fromBudget(fmt.dayMonth(p.date))}</span>
                </span>
                <span className="shrink-0 text-row font-semibold tabular-nums">{fmt.money(-p.amountPence)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {adjusting ? (
        <AdjustDebtSheet
          debt={debt}
          onClose={() => setAdjusting(false)}
          onDone={(message) => {
            setAdjusting(false);
            setStatus(message);
            router.refresh();
          }}
        />
      ) : null}
    </div>
  );
}
