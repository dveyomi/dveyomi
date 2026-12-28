import type { IconName } from "@/components/ds";
import type { Frequency, IsoDate } from "@/lib/calc";
import type { CashWithdrawal } from "@/lib/data/cash";

/** What a tapped row already showed about the thing it opens. Only what the row is sure of: the rest loads. */
export type OpenedRow = {
  name: string;
  pence?: number;
  /** Paid with cash: the local amount, which the form shows instead. */
  cash?: { currency: string; amount: number } | null;
  category?: { name: string; icon: IconName };
  /** An expense's own row: enough, with the form's facts, to lay the form out exactly. */
  expense?: { date: IsoDate; categoryId: string; paidWith: "card" | "cash"; automatic: boolean; fundName: string | null; debtId?: string | null };
  /** The date as the form writes it ("Yesterday, 12 Dec"). */
  dateLabel?: string;
  frequency?: Frequency;
  /** A cash withdrawal's own row, which holds all of it. */
  withdrawal?: CashWithdrawal;
};

/** How long a tap counts for: the screen's loading state starts at once, and an older tap may be out of date. */
const FRESH_MS = 5000;

let opened: { path: string; row: OpenedRow; at: number } | null = null;

/** Called as a row is tapped, so the screen it opens can show these at once (R111). */
export function keepOpened(href: string, row: OpenedRow): void {
  opened = { path: href.split("?")[0], row, at: performance.now() };
}

/** What the row that opened `path` showed, or null when it was opened another way. */
export function openedRow(path: string): OpenedRow | null {
  if (opened?.path !== path) return null;
  return performance.now() - opened.at < FRESH_MS ? opened.row : null;
}
