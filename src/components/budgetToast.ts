/**
 * A toast the Budget tab shows after a screen that leads back to it (D13o's Move → D1m). Kept in
 * this tab's sessionStorage for the one visit: the Budget tab takes it once, so a reload or a later
 * visit doesn't show it again.
 */
export const BUDGET_TOAST = "pocket:budget-toast";

import type { RemovedFromBudget } from "@/lib/data/budgetEdit";

/** D1r from the category's own screen: what Remove from budget took, for the toast and its Undo. */
export type RemovedToast = { kind: "removed"; name: string; spentPence: number; removed: RemovedFromBudget };

/** D1m: what moved into a category, for the toast and its Undo. */
export type MovedToast = { kind: "moved"; moveId: string; categoryId: string; amountPence: number; to: string; from: string[]; categorySources: number };

export type BudgetToast = MovedToast | RemovedToast;

export function keepBudgetToast(toast: BudgetToast): void {
  try {
    window.sessionStorage.setItem(BUDGET_TOAST, JSON.stringify(toast));
  } catch {
    // No toast without storage; the Budget tab still shows what moved.
  }
}

const isRemoved = (r: Partial<RemovedFromBudget> | undefined): r is RemovedFromBudget =>
  typeof r?.categoryId === "string" &&
  Array.isArray(r.allocations) &&
  r.allocations.every((a) => typeof a?.periodId === "string" && Number.isSafeInteger(a.amountPence));

/** The kept toast, once: it is removed as it is read. Anything that isn't one is dropped. */
export function takeBudgetToast(): BudgetToast | null {
  try {
    const raw = window.sessionStorage.getItem(BUDGET_TOAST);
    window.sessionStorage.removeItem(BUDGET_TOAST);
    const parsed = JSON.parse(raw ?? "null") as Partial<BudgetToast> | null;
    if (parsed?.kind === "removed") {
      const r = parsed as Partial<RemovedToast>;
      return typeof r.name === "string" && Number.isSafeInteger(r.spentPence) && isRemoved(r.removed) ? (r as RemovedToast) : null;
    }
    const t = parsed as Partial<MovedToast> | null;
    if (
      t?.kind !== "moved" ||
      typeof t.moveId !== "string" ||
      typeof t.categoryId !== "string" ||
      !Number.isSafeInteger(t.amountPence) ||
      !Number.isSafeInteger(t.categorySources) ||
      typeof t.to !== "string" ||
      !Array.isArray(t.from) ||
      !t.from.every((f) => typeof f === "string")
    )
      return null;
    return t as MovedToast;
  } catch {
    return null;
  }
}
