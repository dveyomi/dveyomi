import type { IsoDate } from "./dates";
import type { YearMonth } from "./expenses";

/** What is left to pay on a debt: owed minus what its linked expenses paid, never below zero. */
export function debtLeft(owedPence: number, paidPence: number): number {
  return Math.max(0, owedPence - paidPence);
}

/** The share of a debt paid so far, 0 to 100. */
export function debtPercent(owedPence: number, paidPence: number): number {
  if (owedPence <= 0) return 100;
  return Math.max(0, Math.min(100, (paidPence / owedPence) * 100));
}

/**
 * The month a debt is paid off at `monthlyPence` a month, with the first payment next month.
 * Null without a monthly amount, or once nothing is left.
 */
export function payoffMonth(leftPence: number, monthlyPence: number | null, today: IsoDate): YearMonth | null {
  if (!monthlyPence || monthlyPence <= 0 || leftPence <= 0) return null;
  const payments = Math.ceil(leftPence / monthlyPence);
  const index = Number(today.slice(0, 4)) * 12 + (Number(today.slice(5, 7)) - 1) + payments;
  const year = Math.floor(index / 12);
  const month = (index % 12) + 1;
  return `${year}-${String(month).padStart(2, "0")}` as YearMonth;
}

/** A category name that reads as paying off debts ("Debts", "Loan", "Clearpay", 債務…). */
export function looksLikeDebt(name: string): boolean {
  return /debt|loan|credit|clearpay|klarna|repay|貸|債/i.test(name);
}
