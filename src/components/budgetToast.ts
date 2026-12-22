/**
 * A toast the Budget tab shows after a screen that leads back to it (D13o's Move → D1m). Kept in
 * this tab's sessionStorage for the one visit: the Budget tab takes it once, so a reload or a later
 * visit doesn't show it again.
 */
export const BUDGET_TOAST = "pocket:budget-toast";

/** D1m: what moved into a category, for the toast and its Undo. */
export type MovedToast = { kind: "moved"; moveId: string; categoryId: string; amountPence: number; to: string; from: string[]; categorySources: number };

export function keepBudgetToast(toast: MovedToast): void {
  try {
    window.sessionStorage.setItem(BUDGET_TOAST, JSON.stringify(toast));
  } catch {
    // No toast without storage; the Budget tab still shows what moved.
  }
}

/** The kept toast, once: it is removed as it is read. Anything that isn't one is dropped. */
export function takeBudgetToast(): MovedToast | null {
  try {
    const raw = window.sessionStorage.getItem(BUDGET_TOAST);
    window.sessionStorage.removeItem(BUDGET_TOAST);
    const t = JSON.parse(raw ?? "null") as Partial<MovedToast> | null;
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
