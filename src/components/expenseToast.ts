/**
 * The toast an expense's own screen leaves for the screen it goes back to (B1d: Delete, then Undo there).
 * Kept in this tab's sessionStorage for the one visit, like budgetToast.ts: the screen takes it once, so a
 * reload or a later visit doesn't show it again.
 */
import type { DeletedExpense } from "@/lib/data/transactions";

export const EXPENSE_TOAST = "pocket:expense-toast";

/** "Deleted · Waitrose £12.50 / Thu 10 Dec · Grocery", and what its Undo puts back. */
export type DeletedToast = { kind: "deleted"; name: string; amountPence: number; date: string; categoryName: string; deleted: DeletedExpense };

export function keepExpenseToast(toast: DeletedToast): void {
  try {
    window.sessionStorage.setItem(EXPENSE_TOAST, JSON.stringify(toast));
  } catch {
    // No toast without storage; the list already shows the expense has gone.
  }
}

/** The kept toast, once: it is removed as it is read. Anything that isn't one is dropped. */
export function takeExpenseToast(): DeletedToast | null {
  try {
    const raw = window.sessionStorage.getItem(EXPENSE_TOAST);
    window.sessionStorage.removeItem(EXPENSE_TOAST);
    const t = JSON.parse(raw ?? "null") as Partial<DeletedToast> | null;
    if (
      t?.kind !== "deleted" ||
      typeof t.name !== "string" ||
      !Number.isSafeInteger(t.amountPence) ||
      typeof t.date !== "string" ||
      typeof t.categoryName !== "string" ||
      typeof t.deleted !== "object" ||
      t.deleted === null
    )
      return null;
    return t as DeletedToast;
  } catch {
    return null;
  }
}
