"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useI18n } from "@/i18n/client";
import { saveBudgetAction } from "@/app/(app)/budget/edit/actions";
import { Button, FieldError, IconCircle, Money, Tip, ProgressBar, ScreenHeader, TextInput, currencyIcon, focusRing, type IconName, FormError } from "@/components/ds";
import Link from "next/link";
import { keepPlanRows } from "@/lib/planRows";
import { categoryIcon, categorySeries } from "./categoryIcon";
import type { IsoDate, Period } from "@/lib/calc";
import type { PaydayMove } from "@/lib/calc/payday";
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
  /**
   * Money moved to savings (to_fund), by fund, positive: "To savings − £50.00" rows (D8s). `name` is
   * null for a fund deleted since.
   */
  toSavings?: { name: string | null; amountPence: number }[];
  rows: Row[];
  /** A tip's "Use £180": that category's amount, filled in. */
  prefill?: { categoryId: string; amountPence: number };
  /** The budget was moved off its payday (D8m, R122): why, in one line. */
  moved?: PaydayMove | null;
};

/**
 * D8 Set the budget (R124): the total first, "Spending money for this budget", split into what's in
 * categories and what's for anything; then "Where it comes from" (income, savings, the read-only Left
 * over, money in from or out to savings) and every category with its amount. When the card scrolls
 * away, a slim bar above Start says what isn't in a category yet (D8b). No categories (D8e): all of it
 * is free. Nothing entered (D8z): grey £0.00 and what to do. On the budget's first day the button reads
 * "Start on Thu 24 Dec"; later, Save budget. It saves this budget (and the next, if planned) as
 * save_budget does.
 */
export function BudgetPlan({ period, today, fromReview, incomePence, savingsPence, leftoverPence, fromSavingsPence = 0, toSavings = [], rows, prefill, moved = null }: Props) {
  const { m, fmt } = useI18n();
  const e = m.editor;
  const [income, setIncome] = useState(incomePence > 0 ? fmt.money(incomePence) : "");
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
  const [cardAway, setCardAway] = useState(false);
  const cardRef = useRef<HTMLElement>(null);
  const colours = categorySeries(rows.map((r) => r.category));

  // The slim bar shows once the top card has scrolled out of view (D8b).
  useEffect(() => {
    const el = cardRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => setCardAway(!entry.isIntersecting));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const blankIncome = income.trim() === "";
  const incomeP = blankIncome ? 0 : fmt.parse(income);
  const savingsP = fmt.parseOptional(savings);
  const toSavingsPence = toSavings.reduce((sum, t) => sum + t.amountPence, 0);
  const spending = (incomeP ?? 0) - (savingsP ?? 0) + leftoverPence + fromSavingsPence - toSavingsPence;
  const parsed = rows.map((r) => {
    const t = (amounts[r.category.id] ?? "").trim();
    const pence = t === "" ? null : fmt.parseOptional(t);
    return { row: r, pence, bad: t !== "" && pence === null };
  });
  const given = parsed.reduce((sum, p) => sum + (p.pence ?? 0), 0);
  const free = spending - given;
  const valid = incomeP !== null && incomeP > 0 && savingsP !== null && savingsP >= 0 && parsed.every((p) => !p.bad);
  // D8z: nothing entered yet, so nothing to show but what to do. A cleared income on a filled-in plan is a mistake.
  const nothing = incomePence === 0 && blankIncome && spending === 0;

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
  const inputs = [
    leftoverPence !== 0 ? "leftover" : null,
    fromSavingsPence > 0 ? "from" : null,
    ...toSavings.map((_, i) => `to${i}`),
  ].filter((k): k is string => k !== null);
  const last = inputs.at(-1);
  useEffect(() => keepPlanRows(inputs.length), [inputs.length]);
  const inCategoriesShare = spending > 0 ? Math.min(100, (given / spending) * 100) : 0;
  const why = moved
    ? e.movedWhy(fmt.shortDate(period.start), fmt.month(moved.month), moved.day, "holiday" in moved ? moved.holiday : e.movedOnWeekday(moved.weekday))
    : null;

  return (
    <div className="flex min-h-dvh flex-col gap-4 pb-6" aria-busy={pending || undefined}>
      <ScreenHeader
        kind="back"
        backHref={fromReview ? "/review" : "/budget"}
        title={fromReview ? e.nextBudgetTitle : m.budget.editTitle}
        subtitle={fmt.periodRange(period.start, period.end)}
      />

      <section ref={cardRef} className="flex flex-col gap-2.5 rounded-lg bg-card p-4 shadow-card">
        <span className="text-label text-muted">{e.spendingForBudget}</span>
        <span className={`-mt-1 ${nothing ? "text-muted-2" : ""}`}>
          <Money pence={spending} size="card" />
        </span>
        {nothing ? (
          <span className="-mt-1 text-label text-muted">{e.addIncomeFirst}</span>
        ) : rows.length === 0 ? (
          <span className="-mt-1 text-label text-muted">{e.allFree}</span>
        ) : (
          <>
            <ProgressBar size="summary" tone="plain" valuePercent={inCategoriesShare} />
            <span className="flex justify-between gap-2 text-label text-muted">
              <Bold text={e.inCategories(fmt.money(given))} part={fmt.money(given)} />
              {free >= 0 ? <Bold text={e.forAnything(fmt.money(free))} part={fmt.money(free)} /> : null}
            </span>
            {free < 0 ? <FieldError announce>{e.givenTooMuch(fmt.money(-free))}</FieldError> : null}
          </>
        )}
      </section>

      {why ? (
        <Tip tone="info">
          <Bold text={why} part={fmt.shortDate(period.start)} tone="inherit" />
        </Tip>
      ) : null}

      <h2 className="-mb-2 px-1 pt-1 text-label font-semibold text-muted">{e.whereFrom}</h2>
      <section className="rounded-lg bg-card px-4 py-1 shadow-card">
        <div className="flex min-h-row flex-wrap items-center gap-x-3 border-b border-border py-2">
          <IconCircle icon={currencyIcon(fmt.currency)} tone={6} />
          <span className="min-w-0 flex-1 truncate text-row">{e.income}</span>
          <TextInput
            {...amountField}
            label={e.income}
            value={income}
            placeholder={fmt.money(0)}
            error={incomeP === null || (incomeP <= 0 && !nothing) ? required : undefined}
            onChange={(ev) => setIncome(ev.target.value)}
          />
        </div>
        <div className={`flex min-h-row flex-wrap items-center gap-x-3 py-2 ${inputs.length > 0 ? "border-b border-border" : ""}`}>
          <IconCircle icon="savings" tone="brand" />
          <span className="min-w-0 flex-1 truncate text-row">{e.savings}</span>
          <TextInput {...amountField} label={e.savings} value={savings} error={savingsP === null ? optional : undefined} onChange={(ev) => setSavings(ev.target.value)} />
        </div>
        {leftoverPence !== 0 ? (
          <ReadOnlyRow
            icon={currencyIcon(fmt.currency)}
            tone={6}
            title={leftoverPence > 0 ? e.leftOver : e.wentOver}
            caption={e.fromLast}
            amount={leftoverPence > 0 ? fmt.money(leftoverPence) : `−${fmt.money(-leftoverPence)}`}
            divider={last !== "leftover"}
          />
        ) : null}
        {fromSavingsPence > 0 ? (
          <ReadOnlyRow icon="savings" tone="brand" title={e.fromSavings} caption={e.movedIn} amount={fmt.money(fromSavingsPence)} divider={last !== "from"} />
        ) : null}
        {toSavings.map((t, i) => (
          <ReadOnlyRow
            key={`${t.name}-${i}`}
            icon="savings"
            tone="brand"
            title={e.toSavings}
            caption={t.name ?? e.deletedFund}
            amount={`− ${fmt.money(t.amountPence)}`}
            divider={last !== `to${i}`}
          />
        ))}
      </section>

      <section aria-labelledby="plan-categories" className={`rounded-lg bg-card px-4 shadow-card ${rows.length === 0 ? "pt-1 pb-4" : "py-1"}`}>
        <div className="flex min-h-12 items-center justify-between">
          <h2 id="plan-categories" className="text-heading font-semibold">
            {m.budget.categoriesHeading}
          </h2>
          {rows.length > 0 ? (
            <Link href="/budget/categories/new" className={`-mr-2 flex min-h-icon-button items-center rounded-pill px-2 text-row font-semibold text-accent-fg ${focusRing}`}>
              {m.budget.addCategory}
            </Link>
          ) : null}
        </div>
        {rows.length === 0 ? (
          <>
            <p className="mb-3 text-label text-muted">{e.giveAJob}</p>
            <Button size="card" variant="outline" href="/budget/categories/new">
              {e.addACategory}
            </Button>
          </>
        ) : null}
        {parsed.map(({ row, bad }, i) => (
          <div key={row.category.id} className={`flex min-h-row flex-wrap items-center gap-x-3 py-2 ${i < parsed.length - 1 ? "border-b border-border" : ""}`}>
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
      </section>

      {error ? <FormError>{error}</FormError> : null}

      <div className="sticky bottom-0 mt-auto flex flex-col gap-3 bg-linear-to-b from-transparent to-bg to-30% pt-6 pb-2">
        {cardAway && rows.length > 0 && !nothing ? (
          <div role="status" className="flex animate-slim-in flex-col gap-2 rounded-lg bg-card px-3.5 py-3 shadow-card motion-reduce:animate-none">
            <span className="text-label">
              <Bold text={e.notInCategory(fmt.money(Math.max(0, free)))} part={fmt.money(Math.max(0, free))} />
            </span>
            <ProgressBar size="summary" tone="plain" valuePercent={inCategoriesShare} />
          </div>
        ) : null}
        <Button size="bottom" variant="primary" disabled={pending || !valid} onClick={save}>
          {today === period.start ? e.startOn(fmt.shortDate(period.start)) : e.saveBudget}
        </Button>
      </div>
    </div>
  );
}

/** `text` with `part` (an amount) in semibold ink: "£1,850.00 in categories". */
function Bold({ text, part, tone = "ink" }: { text: string; part: string; tone?: "ink" | "inherit" }) {
  const at = text.indexOf(part);
  const wrap = tone === "ink" ? "whitespace-nowrap" : "";
  if (at < 0) return <span className={wrap}>{text}</span>;
  return (
    <span className={wrap}>
      {text.slice(0, at)}
      <b className={`font-semibold tabular-nums ${tone === "ink" ? "text-text" : ""}`}>{part}</b>
      {text.slice(at + part.length)}
    </span>
  );
}

/** A figure D8 shows but doesn't edit: Left over from the last budget, or money in from or out to savings. */
function ReadOnlyRow({ icon, tone, title, caption, amount, divider }: { icon: IconName; tone: 6 | "brand"; title: string; caption: string; amount: string; divider: boolean }) {
  return (
    <div className={`flex min-h-row items-center gap-3 py-2 ${divider ? "border-b border-border" : ""}`}>
      <IconCircle icon={icon} tone={tone} />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-row">{title}</span>
        <span className="text-label text-muted">{caption}</span>
      </div>
      <span className="w-28 shrink-0 px-3 text-right text-row tabular-nums">{amount}</span>
    </div>
  );
}
