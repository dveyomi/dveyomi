"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { KeptExpenseToast } from "./KeptExpenseToast";
import { useI18n } from "@/i18n/client";
import { deleteCategoryAction, removeCategoryFromBudgetAction } from "@/app/(app)/budget/actions";
import { BottomSheet, Button, EmptyState, ExpenseRow, FormError, Icon, IconCircle, PopoverMenu, ScreenHeader, SummaryCard, focusRing, type PopoverMenuItem } from "@/components/ds";
import { categoryIcon, categorySeries } from "./categoryIcon";
import { editHref } from "./TransactionList";
import { formatLocal } from "@/lib/cashCurrency";
import { keepOpened } from "@/lib/openedRow";
import type { CategoryFigure, IsoDate, Period } from "@/lib/calc";
import type { CategoryUse } from "@/lib/data/budgetEdit";
import type { CategoryTxn } from "@/lib/data/category";
import type { CategoryRow } from "@/lib/data/types";
import { keepBudgetToast } from "./budgetToast";

type Props = {
  period: Period;
  category: CategoryRow;
  categories: CategoryRow[];
  figure: CategoryFigure | null;
  daysLeft: number;
  transactions: CategoryTxn[];
  /** Why it can't be deleted, or null when it can. */
  inUse: CategoryUse | null;
  today: IsoDate;
  /** Open straight on the delete question (the list's Delete lands here with ?delete=1). */
  startDelete?: boolean;
};

const FIRST = 5;

/**
 * A category's screen (D3, D3e, D12): Back, its name and a ⋯; Left to spend with the bar and one line
 * (no expense count); then its expenses this budget, five at first, "See all 9 expenses" opening the
 * rest in place and "Show less" closing them.
 */
export function CategoryScreen({ period, category, categories, figure, daysLeft, transactions, inUse, today, startDelete = false }: Props) {
  const { m, fmt, locale } = useI18n();
  const b = m.budget;
  const c = m.category;
  const [all, setAll] = useState(false);
  // Only a category nothing uses can be deleted, so the delete question never opens for one in use.
  const [asking, setAsking] = useState(startDelete && inUse === null);
  const [problem, setProblem] = useState<string | null>(null);
  const [, startRemove] = useTransition();
  const router = useRouter();
  const colour = categorySeries(categories).get(category.id) ?? 1;
  const icon = categoryIcon(category);
  const allocated = figure?.allocatedPence ?? 0;
  const spent = figure?.spentPence ?? 0;
  const over = figure ? figure.overPence : 0;
  const addHref = `/expenses/new?category=${category.id}&returnTo=/budget/${category.id}`;
  const shown = all ? transactions : transactions.slice(0, FIRST);

  // R131, R138, D1r: Remove from budget happens at once, as from the budget's own ⋯ menu; the budget
  // shows the toast with Undo. Asks nothing: Undo is the way back.
  function remove() {
    setProblem(null);
    startRemove(async () => {
      const result = await removeCategoryFromBudgetAction(category.id);
      if ("error" in result) return setProblem(result.error);
      keepBudgetToast({ kind: "removed", name: category.name, spentPence: result.spentPence, removed: result.removed });
      router.push("/budget");
    });
  }

  // R12, R138, D2, D2o: the same ⋯ as the category's row on Budget. A category already out of this
  // budget has nothing to move or remove, and one in use can't be deleted.
  const removed = category.removed_from !== null;
  const items: PopoverMenuItem[] = [{ label: c.edit, icon: "edit", href: `/budget/${category.id}/edit` }];
  if (!removed) items.push({ label: b.moveMoney, icon: "move", href: `/budget/cover?category=${category.id}` });
  if (inUse === null) items.push({ label: c.deleteCategory, icon: "trash", onSelect: () => setAsking(true), tone: "danger" });
  else if (!removed) items.push({ label: c.removeFromBudget, icon: "remove", onSelect: remove, tone: "danger" });

  const paidWith = (t: CategoryTxn) =>
    t.fundName ? c.fromFundShort(t.fundName) : t.paidWith === "cash" ? (t.cash ? `${m.cash.cashChoice} ${formatLocal(t.cash.amount, t.cash.currency, locale)}` : m.cash.cashChoice) : m.cash.card;

  return (
    <div className="flex flex-col gap-4">
      <KeptExpenseToast today={today} />
      <ScreenHeader
        kind="back"
        backHref="/budget"
        title={category.name}
        action={
          <PopoverMenu
            look="filled"
            label={c.moreActions}
            items={items}
          />
        }
      />
      {problem ? <FormError>{problem}</FormError> : null}

      <SummaryCard
        icon={<IconCircle icon={icon} tone={colour} size="lg" />}
        label={over > 0 ? b.overByTitle : b.leftToSpend}
        amountPence={over > 0 ? over : allocated - spent}
        amountTone={over > 0 ? "over" : "default"}
        remember={`category:${period.start}:${category.id}`}
        bar={{ spentPence: spent, totalPence: allocated, elapsedShare: elapsed(period, daysLeft), tone: over > 0 ? "over" : "default" }}
        line={<span className="text-caption text-muted">{b.spentOfLine(fmt.money(spent), fmt.money(allocated), fmt.daysLeft(daysLeft))}</span>}
      />

      <section aria-labelledby={transactions.length > 0 ? "expenses-heading" : undefined} className={`rounded-lg bg-card px-4 shadow-card ${transactions.length === 0 ? "py-7" : "py-1"}`}>
        {transactions.length === 0 ? (
          <EmptyState icon={icon} title={c.nothingHereTitle} body={c.nothingHereBody(category.name)} action={{ label: c.addExpense, href: addHref }} />
        ) : (
          <>
            <div className="flex min-h-12 items-center justify-between">
              <h2 id="expenses-heading" className="text-heading font-semibold">
                {c.expenses}
              </h2>
              <Link href={addHref} className={`-mr-2 flex min-h-icon-button items-center rounded-pill px-2 text-row font-semibold text-accent-fg ${focusRing}`}>
                {c.addExpense}
              </Link>
            </div>
            <ul>
              {shown.map((t, i) => (
                <li key={t.id} className={i < shown.length - 1 || transactions.length > FIRST ? "border-b border-border" : undefined}>
                  <ExpenseRow
                    id={t.id}
                    expense={{ name: t.name, categoryName: category.name, amountPence: t.amountPence }}
                    icon={icon}
                    colour={colour}
                    detail={paidWith(t)}
                    paidWith={t.date === today ? m.dates.today : fmt.shortDate(t.date)}
                    href={editHref(t.id, `/budget/${category.id}`)}
                    onOpen={() => keepOpened(editHref(t.id, ""), { name: t.name, pence: t.amountPence, cash: t.cash, category: { name: category.name, icon }, dateLabel: fmt.dateLabel(t.date, today), expense: { ...t, categoryId: category.id } })}
                  />
                </li>
              ))}
            </ul>
            {transactions.length > FIRST ? (
              <button
                type="button"
                onClick={() => setAll((a) => !a)}
                aria-expanded={all}
                className={`flex min-h-12 w-full items-center justify-center gap-1 rounded-sm text-row font-semibold text-accent-fg ${focusRing}`}
              >
                {all ? m.ds.showLess : c.seeAllExpenses(transactions.length)}
                <span className={all ? "rotate-180" : ""}>
                  <Icon name="chevron-down" size="sm" />
                </span>
              </button>
            ) : null}
          </>
        )}
      </section>

      <DeleteSheet open={asking} onClose={() => setAsking(false)} category={category} />
    </div>
  );
}

/** How much of the budget has gone by, for the mark on the bar. */
function elapsed(period: Period, daysLeft: number): number {
  const total = Math.round((Date.parse(period.nextStart) - Date.parse(period.start)) / 86_400_000);
  return total > 0 ? Math.min(1, Math.max(0, (total - daysLeft + 1) / total)) : 0;
}

/**
 * Delete category: a confirmation, because a delete can't be put back. Only a category nothing uses gets
 * here (in use, its ⋯ offers Remove from budget instead). The same look as every delete question (H4-7):
 * the ds danger button naming what goes, then "Keep it".
 */
function DeleteSheet({ open, onClose, category }: { open: boolean; onClose: () => void; category: CategoryRow }) {
  const { m } = useI18n();
  const c = m.category;
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function confirmDelete() {
    start(async () => {
      const result = await deleteCategoryAction(category.id);
      if (result?.error) return setError(result.error);
      onClose();
      router.push("/budget");
    });
  }

  return (
    <BottomSheet open={open} onClose={onClose} title={c.deleteTitle(category.name)} role="alertdialog" dismiss="none" description={c.deleteBody}>
      {error ? <FormError>{error}</FormError> : null}
      <div className="flex flex-col gap-2">
        <Button size="bottom" variant="danger" disabled={pending} onClick={confirmDelete}>
          {pending ? c.deleting : c.deleteCategory}
        </Button>
        <Button size="bottom" variant="text" onClick={onClose}>
          {m.common.keepIt}
        </Button>
      </div>
    </BottomSheet>
  );
}
