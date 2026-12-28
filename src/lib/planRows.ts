/**
 * How many read-only rows (Left over, From savings, To savings) Edit budget had when it was last open on this
 * phone, so its loading state keeps their room and the categories under them don't move (R111). Never an amount.
 */
const KEY = "pocket.planRows";
const MOST = 10;

export function keepPlanRows(n: number) {
  try {
    localStorage.setItem(KEY, String(n));
  } catch {
    // Private browsing: it moves once, as on a first visit.
  }
}

export function planRows(): number {
  try {
    const n = Number(localStorage.getItem(KEY));
    return Number.isInteger(n) && n >= 0 && n <= MOST ? n : 0;
  } catch {
    return 0;
  }
}
