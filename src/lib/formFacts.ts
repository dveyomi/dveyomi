import type { Category, DebtOption } from "@/components/expenseFormLogic";
import type { CashSource, IsoDate } from "@/lib/calc";

/** What the expense, saving and payment forms are drawn from, beyond the thing being edited. */
export type FormFacts = {
  today: IsoDate;
  categories: Category[];
  funds: { id: string; name: string; balancePence?: number }[];
  trips: { id: string; name: string; startDate: IsoDate; endDate: IsoDate; fundId: string | null; flag: string | null }[];
  cashSources: Record<string, CashSource[]>;
  debts: DebtOption[];
  /** This budget's count of expenses per category: the pills go most used first. */
  usage: Record<string, number>;
};

let facts: FormFacts | null = null;

/** The app's frame keeps these up to date, so a form's loading state has the form's own layout (R111). */
export function keepFormFacts(next: FormFacts | null): void {
  facts = next;
}

/** Null until the frame has loaded them, and on the server. */
export function formFacts(): FormFacts | null {
  return facts;
}

/** Signing out: the next person on this browser must not see the last one's categories. */
export function forgetFormFacts(): void {
  facts = null;
}
