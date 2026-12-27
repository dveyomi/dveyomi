"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { Button, Card, FadingAmount, Icon, IconButton, IconCircle, ListCard, ProgressBar, Tip, Toast, focusRing } from "@/components/ds";
import { useI18n } from "@/i18n/client";
import { payoffMonth, type IsoDate } from "@/lib/calc";
import type { DebtView } from "@/lib/data/debts";
import { parseColour } from "./categoryIcon";
import { AdjustDebtSheet, DebtMenu, DeleteDebtSheet, debtIcon, logPaymentHref, type DebtSheet } from "./debtParts";

/**
 * G3, a debt's own screen: Back and ⋯ (G2); its icon, name and Left to pay; a card with what's paid of what
 * was owed, an 8 bar and the plan; Log a payment and Adjust balance; the recurring payment it's linked to
 * (or Link one); and the payments.
 */
export function DebtScreen({ debt, today, debtCategoryId }: { debt: DebtView; today: IsoDate; debtCategoryId: string | null }) {
  const { fmt, m } = useI18n();
  const d = m.debts;
  const router = useRouter();
  const paymentsId = useId();
  const [sheet, setSheet] = useState<DebtSheet | null>(null);
  const [toast, setToast] = useState<{ n: number; message: string } | null>(null);
  const colour = parseColour(debt.colour) ?? 1;
  const month = payoffMonth(debt.leftPence, debt.monthlyPence, today);
  const here = `/budget/debts/${debt.id}`;
  const rule = debt.rules[0];

  function done(message: string) {
    setSheet(null);
    if (message === d.deleted) return router.push("/budget?tab=debts");
    setToast((t) => ({ n: (t?.n ?? 0) + 1, message }));
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-4 pb-6">
      <div className="flex items-center justify-between">
        <IconButton icon="back" label={d.backToDebts} href="/budget?tab=debts" />
        <DebtMenu debt={debt} debtCategoryId={debtCategoryId} returnTo={here} onOpen={setSheet} look="filled" />
      </div>

      <div className="flex flex-col items-center text-center">
        <IconCircle icon={debtIcon(debt)} tone={colour} size="xl" />
        <h1 className="mt-2 max-w-full truncate text-heading font-semibold">{debt.name}</h1>
        <span className="mt-2.5 text-caption text-muted">{debt.leftPence === 0 ? d.paidOffOn : d.leftToPay}</span>
        <FadingAmount className="text-hero font-semibold tracking-tight tabular-nums" text={fmt.money(debt.leftPence)} remember={`debt:${debt.id}`} />
      </div>

      <Card>
        <div className="flex flex-col gap-2.5">
          <div className="flex justify-between gap-2 text-label tabular-nums">
            <span className="min-w-0 truncate font-semibold">{d.paidOfCard(fmt.moneyTrim(Math.max(0, debt.paidPence)), fmt.moneyTrim(debt.owedPence))}</span>
            {debt.monthlyPence ? <span className="shrink-0 text-muted">{d.perMonth(fmt.moneyTrim(debt.monthlyPence))}</span> : null}
          </div>
          <ProgressBar valuePercent={Math.max(0, Math.min(100, debt.percent))} size="summary" colour={colour} remember={`debt-bar:${debt.id}`} />
          {month && debt.monthlyPence && debt.leftPence > 0 ? <Tip tone="info" plain>{d.plan(fmt.moneyTrim(debt.monthlyPence), fmt.monthYear(month))}</Tip> : null}
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-2">
        <Button href={logPaymentHref(debt.id, debtCategoryId, here)} size="bottom" variant="primary">
          {d.logPayment}
        </Button>
        <Button size="bottom" variant="tonal" onClick={() => setSheet("adjust")}>
          {d.adjustBalance}
        </Button>
      </div>

      <ListCard startsWith="row">
        <Link
          href={rule ? `/expenses/recurring/${rule.id}` : `${here}/edit`}
          aria-label={`${d.recurringPayment} ${rule?.name ?? d.linkOne}`}
          className={`flex min-h-picker items-center gap-3 rounded-md text-row ${focusRing}`}
        >
          <span className="text-muted">
            <Icon name="repeat" size="md" />
          </span>
          <span className="min-w-0 flex-1 truncate text-muted">{d.recurringPayment}</span>
          <span className={`min-w-0 max-w-1/2 truncate font-semibold ${rule ? "text-text" : "text-accent-fg"}`}>{rule?.name ?? d.linkOne}</span>
        </Link>
      </ListCard>

      <section aria-labelledby={paymentsId} className="flex flex-col gap-2">
        <h2 id={paymentsId} className="mx-1 mt-1 text-label font-semibold text-muted">
          {d.payments}
        </h2>
        {debt.payments.length === 0 ? (
          <Card>
            <p className="text-center text-body text-muted">{d.noPayments}</p>
          </Card>
        ) : (
          <ListCard startsWith="row">
            <ul aria-labelledby={paymentsId} className="flex flex-col">
              {debt.payments.map((p) => (
                <li key={p.id} className="flex min-h-row items-center gap-3 border-b border-border last:border-b-0">
                  <IconCircle icon="pound" tone="neutral" />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-row font-medium">{p.name}</span>
                    <span className="truncate text-caption text-muted">{p.fromFund ? d.fromFund(fmt.dayMonth(p.date), p.fromFund) : d.fromBudget(fmt.dayMonth(p.date))}</span>
                  </span>
                  <span className="shrink-0 text-row font-semibold whitespace-nowrap tabular-nums">−{fmt.money(p.amountPence)}</span>
                </li>
              ))}
            </ul>
          </ListCard>
        )}
      </section>

      {sheet === "adjust" ? <AdjustDebtSheet debt={debt} onClose={() => setSheet(null)} onDone={done} /> : null}
      {sheet === "delete" ? <DeleteDebtSheet debt={debt} onClose={() => setSheet(null)} onDone={done} /> : null}
      {toast ? <Toast key={toast.n} message={toast.message} onClose={() => setToast(null)} /> : null}
    </div>
  );
}
