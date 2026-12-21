"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useI18n } from "@/i18n/client";
import { saveBudgetAction } from "@/app/(app)/budget/edit/actions";
import { Button, Icon, IconCircle, ScreenHeader, TextInput, currencyIcon, focusRing, type IconName, FormError } from "@/components/ds";
import { categoryIcon, categorySeries } from "./categoryIcon";
import type { IsoDate, Period } from "@/lib/calc";
import type { CategoryRow } from "@/lib/data/types";
import { hasMinorUnit } from "@/lib/locale";

type Row = { category: CategoryRow; /** This budget's amount; null for a category outside it. */ amountPence: number | null };

type Props = {
  period: Period;
  today: IsoDate;
  /** Reached from the review: "Next budget", Back to the review. */
  fromReview: boolean;
  incomePence: number;
  savingsPence: number;
  /** What the last budget left (or, below zero, went over), carried into this one. Read-only here. */
  leftoverPence: number;
  /** Money moved into this budget from savings (D13, the Saving tab): its own read-only row. */
  fromSavingsPence?: number;
  /** Money moved out of this budget to savings mid-budget (to_fund), by fund, positive: "To savings − £50.00" rows (D8s). */
  toSavings?: { name: string; amountPence: number }[];
  rows: Row[];
  /** A tip's "Use £180": that category's amount, filled in. */
  prefill?: { categoryId: string; amountPence: number };
};

/**
 * D8 Set the budget: income and savings, the read-only "Left over · From your last budget", spending
 * money, then every category with its amount and what is still to give out. On the budget's first day
 * the button reads "Start on Thu 24 Dec"; later, Save budget. It saves this budget (and the next, if
 * planned) as save_budget does.
 */
export function BudgetPlan({ period, today, fromReview, incomePence, savingsPence, leftoverPence, fromSavingsPence = 0, toSavings = [], rows, prefill }: Props) {
  const { m, fmt } = useI18n();
  const e = m.editor;
  const [income, setIncome] = useState(fmt.money(incomePence));
  const [savings, setSavings] = useState(fmt.money(savingsPence));
  const [amounts, setAmounts] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      rows.map((r) => {
        const pence = prefill?.categoryId === r.category.id ? prefill.amountPence : r.amountPence;
        return [r.category.id, pence === null ? "" : fmt.money(pence)];
      }),
    ),
  );
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const colours = categorySeries(rows.map((r) => r.category));

  const incomeP = fmt.parse(income);
  const savingsP = fmt.parseOptional(savings);
  const toSavingsPence = toSavings.reduce((sum, t) => sum + t.amountPence, 0);
  const spending = (incomeP ?? 0) - (savingsP ?? 0) + leftoverPence + fromSavingsPence - toSavingsPence;
  const parsed = rows.map((r) => {
    const t = (amounts[r.category.id] ?? "").trim();
    const pence = t === "" ? null : fmt.parseOptional(t);
    return { row: r, pence, bad: t !== "" && pence === null };
  });
  const given = parsed.reduce((sum, p) => sum + (p.pence ?? 0), 0);
  const left = spending - given;
  const valid = incomeP !== null && incomeP > 0 && savingsP !== null && savingsP >= 0 && parsed.every((p) => !p.bad);

  function save() {
    start(async () => {
      const result = await saveBudgetAction({
        incomePence: incomeP,
        savingsPence: savingsP,
        scope: "this",
        categories: parsed
          .filter((p) => p.row.amountPence !== null || (p.pence ?? 0) > 0)
          .map((p) => ({ id: p.row.category.id, name: p.row.category.name, kind: p.row.category.kind, amountPence: p.pence ?? 0 })),
      });
      if (result?.error) setError(result.error);
    });
  }

  const required = m.validation.amountRequired[fmt.currency](hasMinorUnit(fmt.currency) ? "12.50" : "1250");
  const optional = m.validation.amountOptional[fmt.currency];
  const amountField = { size: "amount" as const, align: "end" as const, inputMode: "decimal" as const, autoComplete: "off" };

  return (
    <div className="flex min-h-dvh flex-col gap-4 pb-6" aria-busy={pending || undefined}>
      <ScreenHeader
        kind="back"
        backHref={fromReview ? "/review" : "/budget"}
        title={fromReview ? e.nextBudgetTitle : m.budget.editTitle}
        subtitle={fmt.periodRange(period.start, period.end)}
      />

      <section className="rounded-lg bg-card px-4 py-1 shadow-card">
        <div className="flex min-h-row flex-wrap items-center gap-x-3 border-b border-border py-2.5">
          <IconCircle icon={currencyIcon(fmt.currency)} tone={6} />
          <span className="min-w-0 flex-1 truncate text-row">{e.income}</span>
          <TextInput {...amountField} label={e.income} value={income} error={incomeP === null || incomeP <= 0 ? required : undefined} onChange={(ev) => setIncome(ev.target.value)} />
        </div>
        <div className={`flex min-h-row flex-wrap items-center gap-x-3 py-2.5 ${leftoverPence !== 0 || fromSavingsPence > 0 || toSavings.length > 0 ? "border-b border-border" : ""}`}>
          <IconCircle icon="savings" tone="brand" />
          <span className="min-w-0 flex-1 truncate text-row">{e.savings}</span>
          <TextInput {...amountField} label={e.savings} value={savings} error={savingsP === null ? optional : undefined} onChange={(ev) => setSavings(ev.target.value)} />
        </div>
        {leftoverPence !== 0 ? (
          <ReadOnlyRow
            icon={currencyIcon(fmt.currency)}
            title={leftoverPence > 0 ? e.leftOver : e.wentOver}
            caption={e.fromLast}
            amount={leftoverPence > 0 ? fmt.money(leftoverPence) : `−${fmt.money(-leftoverPence)}`}
            divider={fromSavingsPence > 0 || toSavings.length > 0}
          />
        ) : null}
        {fromSavingsPence > 0 ? (
          <ReadOnlyRow icon="savings" title={e.fromSavings} caption={e.movedIn} amount={fmt.money(fromSavingsPence)} divider={toSavings.length > 0} />
        ) : null}
        {toSavings.map((t, i) => (
          <ReadOnlyRow key={t.name} icon="savings" title={e.toSavings} caption={t.name} amount={`− ${fmt.money(t.amountPence)}`} divider={i < toSavings.length - 1} />
        ))}
      </section>

      <p className="flex items-center justify-between px-1 text-row">
        <span>{e.spendingMoney}</span>
        <b className="font-semibold tabular-nums">{fmt.money(spending)}</b>
      </p>

      <section aria-labelledby="plan-categories" className="rounded-lg bg-card px-4 py-1 shadow-card">
        <div className="flex min-h-12 items-center justify-between">
          <h2 id="plan-categories" className="text-heading font-semibold">
            {m.budget.categoriesHeading}
          </h2>
          <Link href="/budget/categories/new" className={`-mr-2 flex min-h-icon-button items-center rounded-pill px-2 text-row font-semibold text-accent-fg ${focusRing}`}>
            {m.budget.addCategory}
          </Link>
        </div>
        {parsed.map(({ row, bad }) => (
          <div key={row.category.id} className="flex min-h-row flex-wrap items-center gap-x-3 border-b border-border py-2.5">
            <IconCircle icon={categoryIcon(row.category)} tone={colours.get(row.category.id) ?? 1} />
            <span className="min-w-0 flex-1 truncate text-row">{row.category.name}</span>
            <TextInput
              {...amountField}
              label={e.amountFor(row.category.name)}
              error={bad ? optional : undefined}
              autoFocus={prefill?.categoryId === row.category.id}
              placeholder={fmt.moneyTrim(0)}
              value={amounts[row.category.id] ?? ""}
              onChange={(ev) => setAmounts((a) => ({ ...a, [row.category.id]: ev.target.value }))}
            />
          </div>
        ))}
        <p className={`flex min-h-picker items-center justify-between gap-2 text-label ${left === 0 ? "text-positive-fg" : left < 0 ? "text-danger-fg" : "text-warning-fg"}`}>
          {left === 0 ? (
            <span className="flex items-center gap-1.5">
              <Icon name="check" size="sm" />
              {e.allGiven}
            </span>
          ) : left < 0 ? (
            <span>{e.givenTooMuch(fmt.money(-left))}</span>
          ) : (
            <span>{e.stillToGive(fmt.money(left))}</span>
          )}
          <span className="tabular-nums">{e.ofSpending(fmt.money(given), fmt.money(spending))}</span>
        </p>
      </section>

      {error ? (
        <FormError>
          {error}
        </FormError>
      ) : null}

      <div className="mt-auto">
        <Button size="bottom" variant="primary" disabled={pending || !valid} onClick={save}>
          {today === period.start ? e.startOn(fmt.shortDate(period.start)) : e.saveBudget}
        </Button>
      </div>
    </div>
  );
}

/** A figure D8 shows but doesn't edit: Left over from the last budget, or money in from savings. */
function ReadOnlyRow({ icon, title, caption, amount, divider }: { icon: IconName; title: string; caption: string; amount: string; divider: boolean }) {
  return (
    <div className={`flex min-h-row items-center gap-3 ${divider ? "border-b border-border" : ""}`}>
      <IconCircle icon={icon} tone={6} />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="text-row">{title}</span>
        <span className="text-caption text-muted">{caption}</span>
      </div>
      <span className="w-28 shrink-0 px-3 text-right text-body tabular-nums">{amount}</span>
    </div>
  );
}
