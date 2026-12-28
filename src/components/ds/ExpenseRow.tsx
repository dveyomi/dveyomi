"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { useI18n } from "@/i18n/client";
import type { ExpenseTxn } from "@/lib/data/expenses";
import { focusRing } from "./focus";
import type { IconName } from "./Icon";
import { IconCircle } from "./IconCircle";
import { unmarkAdded, useJustAdded } from "./justAdded";
import type { Series } from "./series";

type Props = {
  /** The expense's id: its row is tinted once when it was just added (R148). */
  id?: string;
  expense: Pick<ExpenseTxn, "name" | "categoryName" | "amountPence">;
  /** The category's look, worked out once with `categorySeries` (R88). */
  icon: IconName;
  colour: Series;
  /** How it was paid: "Card", "Cash NT$80". On a category's screen, the date ("Tue 8 Dec"). */
  paidWith: string;
  /** In place of the category under the name: how it was paid, on a category's screen (D3). */
  detail?: string;
  href?: string;
  /** Runs as the row is tapped, before its screen opens (R111). */
  onOpen?: () => void;
};

/** Runs `then` once `el` can be seen, clear of the bottom nav; at once in a browser that can't tell. Returns how to stop waiting. */
function whenOnScreen(el: Element, then: () => void): () => void {
  if (typeof IntersectionObserver === "undefined") {
    then();
    return () => {};
  }
  const watcher = new IntersectionObserver(
    (entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      watcher.disconnect();
      then();
    },
    { rootMargin: "0px 0px -15% 0px" },
  );
  watcher.observe(el);
  return () => watcher.disconnect();
}

/** DS3 Expense row, 64: icon, name over category, amount over how it was paid (R60). */
export function ExpenseRow({ id, expense, icon, colour, paidWith, detail, href, onOpen }: Props) {
  const { fmt } = useI18n();
  const isNew = useJustAdded(id);
  const link = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    const el = link.current;
    if (!isNew || !id || !el) return;
    const faded = () => unmarkAdded([id]);
    el.addEventListener("animationend", faded);
    const stopWaiting = whenOnScreen(el, () => el.setAttribute("data-seen", ""));
    return () => {
      stopWaiting();
      el.removeEventListener("animationend", faded);
      el.removeAttribute("data-seen");
    };
  }, [isNew, id]);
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
    <Link ref={link} data-expense-row href={href} onClick={onOpen} className={`${classes} press-row ${isNew ? "row-added" : ""} ${focusRing}`}>
      {body}
    </Link>
  ) : (
    <div data-expense-row className={classes}>
      {body}
    </div>
  );
}
