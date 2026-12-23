/**
 * "2 expenses added to Taiwan · Undo" (H4-15, H4-16, TS2): H4-11 keeps it for the trip screen it goes back to,
 * in this tab's sessionStorage for half a minute, like expenseToast.ts. The trip screen takes it once; a toast
 * kept for another trip, or too old, is dropped (R131 rule 1).
 */
export const PAID_BEFORE_TOAST = "pocket:paid-before-toast";
const PAID_BEFORE_TOAST_MS = 30_000;

export type PaidBeforeToast = { tripId: string; ids: string[]; count: number };

export function keepPaidBeforeToast(toast: PaidBeforeToast): void {
  try {
    window.sessionStorage.setItem(PAID_BEFORE_TOAST, JSON.stringify({ ...toast, at: Date.now() }));
  } catch {
    // No toast without storage; the trip already shows them.
  }
}

export function takePaidBeforeToast(tripId: string): PaidBeforeToast | null {
  try {
    const raw = window.sessionStorage.getItem(PAID_BEFORE_TOAST);
    window.sessionStorage.removeItem(PAID_BEFORE_TOAST);
    const t = JSON.parse(raw ?? "null") as Partial<PaidBeforeToast & { at: number }> | null;
    if (
      !t ||
      t.tripId !== tripId ||
      !Array.isArray(t.ids) ||
      !t.ids.every((id) => typeof id === "string") ||
      typeof t.count !== "number" ||
      typeof t.at !== "number" ||
      Date.now() - t.at > PAID_BEFORE_TOAST_MS
    )
      return null;
    return { tripId, ids: t.ids, count: t.count };
  } catch {
    return null;
  }
}
