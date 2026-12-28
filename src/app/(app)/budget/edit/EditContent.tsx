import { redirect } from "next/navigation";
import { BudgetPlan } from "@/components/BudgetPlan";
import { leftOverFromLast, withLastToSavings } from "@/lib/calc/budget";
import { paydayMove } from "@/lib/calc/payday";
import { loadBudgetView } from "@/lib/data/budget";
import { loadBudgetEditor } from "@/lib/data/budgetEdit";
import { loadPayContext } from "@/lib/data/payday";
import { savedKey } from "@/lib/savedKey";
import { createClient, getUserId } from "@/lib/supabase/server";
import { getToday } from "@/lib/today";

type EditContentProps = {
  searchParams: Promise<{ from?: string | string[]; category?: string | string[]; amount?: string | string[] }>;
};

const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

/**
 * D8: the current budget's income, savings, the left over carried from the last budget (read-only:
 * the pool less income and savings), money moved to savings in the last budget and this one (D8s),
 * why the budget doesn't start on payday (D8m), and every category with this budget's amount. From the review
 * (?from=review) it is the "Next budget"; a tip's "Use £180" arrives as ?category=&amount=.
 * A user with no budget yet is sent to onboarding.
 */
export async function EditContent({ searchParams }: EditContentProps) {
  if (!(await getUserId())) redirect("/login");
  const [supabase, today, params] = await Promise.all([createClient(), getToday(), searchParams]);
  const editor = await loadBudgetEditor(supabase, today);
  if (!editor) redirect("/onboarding");
  const [view, pay] = await Promise.all([loadBudgetView(supabase, today), loadPayContext(supabase)]);
  if (!view.summary) redirect("/onboarding");
  // The stored budget's own dates always win (R122); the line only explains a start the pay settings give.
  const moved = paydayMove(view.period.start, pay.pay, pay.holidays);
  const carried = withLastToSavings(leftOverFromLast(view.summary, editor.fromSavingsPence, editor.toSavingsPence), editor.lastToSavings, editor.toSavings);

  const { budget } = editor;
  const amounts = new Map(budget.categories.map((c) => [c.id, c.amountPence]));
  const rows = view.categories.map((category) => ({ category, amountPence: amounts.get(category.id) ?? null }));
  const categoryId = one(params.category);
  const amount = Number(one(params.amount));
  const prefill =
    categoryId && rows.some((r) => r.category.id === categoryId) && Number.isSafeInteger(amount) && amount >= 0
      ? { categoryId, amountPence: amount }
      : undefined;

  return (
    <BudgetPlan
      key={savedKey(budget.incomePence, budget.savingsPence, rows.map((r) => [r.category.id, r.amountPence]), prefill)}
      period={view.period}
      today={today}
      fromReview={one(params.from) === "review"}
      incomePence={budget.incomePence}
      savingsPence={budget.savingsPence}
      leftoverPence={carried.leftoverPence}
      fromSavingsPence={editor.fromSavingsPence}
      toSavings={carried.toSavings}
      moved={moved}
      rows={rows}
      prefill={prefill}
    />
  );
}
