"use client";

import Link from "next/link";
import { useI18n } from "@/i18n/client";
import type { ExpenseTxn } from "@/lib/data/expenses";
import { focusRing } from "./focus";
import type { IconName } from "./Icon";
import { IconCircle } from "./IconCircle";
import type { Series } from "./series";

type Props = {
  expense: Pick<ExpenseTxn, "name" | "categoryName" | "amountPence">;
  /** The category's look, worked out once with `categorySeries` (R88). */
  icon: IconName;
  colour: Series;
  /** How it was paid: "Card", "Cash NT$80". On a category's screen, the date ("Tue 8 Dec"). */
  paidWith: string;
  /** In place of the category under the name: how it was paid, on a category's screen (D3). */
  detail?: string;
  href?: string;
};

/** DS3 Expense row, 64: icon, name over category, amount over how it was paid (R60). */
export function ExpenseRow({ expense, icon, colour, paidWith, detail, href }: Props) {
  const { fmt } = useI18n();
  const body = (
    <>
      <IconCircle icon={icon} tone={colour} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-row font-medium">{expense.name}</span>
        <span className="truncate text-caption text-muted">{detail ?? expense.categoryName}</span>
      </span>
      <span className="flex shrink-0 flex-col items-end">
        <span className="text-row font-semibold whitespace-nowrap tabular-nums">{fmt.money(expense.amountPence)}</span>
        <span className="text-caption whitespace-nowrap text-muted">{paidWith}</span>
      </span>
    </>
  );
  const classes = "flex h-row items-center gap-3";
  return href !== undefined ? (
    <Link data-expense-row href={href} className={`${classes} press-row ${focusRing}`}>
      {body}
    </Link>
  ) : (
    <div data-expense-row className={classes}>
      {body}
    </div>
  );
}
