/**
 * The toast an expense's own screen leaves for the screen it goes back to (B1d: Delete, then Undo there).
 * Kept in this tab's sessionStorage for that screen only, for half a minute, like budgetToast.ts: the
 * first screen with a KeptExpenseToast takes it, and shows it only if it is the screen it was kept for.
 * So a toast never turns up later, somewhere else, with a live Undo (R131 rule 1).
 */
import type { DeletedExpense } from "@/lib/data/transactions";

export const EXPENSE_TOAST = "pocket:expense-toast";
/** How long a kept toast waits for its screen. */
export const EXPENSE_TOAST_MS = 30_000;

/** "Deleted · Waitrose £12.50 / Thu 10 Dec · Grocery", and what its Undo puts back. */
export type DeletedToast = { kind: "deleted"; name: string; amountPence: number; date: string; categoryName: string; deleted: DeletedExpense };
type Kept = DeletedToast & { path: string; at: number };

/** The path a returnTo URL lands on, without its query. */
const pathOf = (url: string) => url.split(/[?#]/)[0] || "/";

export function keepExpenseToast(toast: DeletedToast, returnTo: string): void {
  try {
    const kept: Kept = { ...toast, path: pathOf(returnTo), at: Date.now() };
    window.sessionStorage.setItem(EXPENSE_TOAST, JSON.stringify(kept));
  } catch {
    // No toast without storage; the list already shows the expense has gone.
  }
}

/**
 * The kept toast, once, if it was kept for `path` in the last half minute: it is removed as it is read,
 * whichever screen reads it. Anything that isn't one is dropped.
 */
export function takeExpenseToast(path: string = window.location.pathname): DeletedToast | null {
  try {
    const raw = window.sessionStorage.getItem(EXPENSE_TOAST);
    window.sessionStorage.removeItem(EXPENSE_TOAST);
    const t = JSON.parse(raw ?? "null") as Partial<Kept> | null;
    if (
      t?.kind !== "deleted" ||
      typeof t.name !== "string" ||
      !Number.isSafeInteger(t.amountPence) ||
      typeof t.date !== "string" ||
      typeof t.categoryName !== "string" ||
      typeof t.deleted !== "object" ||
      t.deleted === null ||
      t.path !== pathOf(path) ||
      typeof t.at !== "number" ||
      Date.now() - t.at > EXPENSE_TOAST_MS
    )
      return null;
    const { kind, name, amountPence, date, categoryName, deleted } = t as Kept;
    return { kind, name, amountPence, date, categoryName, deleted };
  } catch {
    return null;
  }
}
