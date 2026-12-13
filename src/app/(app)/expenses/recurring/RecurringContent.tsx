import { redirect } from "next/navigation";
import { RecurringScreen } from "@/components/RecurringScreen";
import { loadRecurringView, loadUpcoming } from "@/lib/data/recurring";
import { loadExpenseOptions } from "@/lib/data/transactions";
import { createClient, getUserId } from "@/lib/supabase/server";
import { getToday } from "@/lib/today";

/** Recurring payments: Upcoming and All, or suggestions to add the first one. ?tab=all opens All. */
export async function RecurringContent({ tab }: { tab: "upcoming" | "all" }) {
  if (!(await getUserId())) redirect("/login");
  const [supabase, today] = await Promise.all([createClient(), getToday()]);
  const [{ rules, period }, upcoming, { categories }] = await Promise.all([
    loadRecurringView(supabase, today),
    loadUpcoming(supabase, today),
    loadExpenseOptions(supabase),
  ]);
  return (
    <div className="flex max-w-phone flex-col gap-4 lg:max-w-2xl">
      <RecurringScreen upcoming={upcoming} rules={rules} today={today} period={period} categories={categories} initialTab={tab} />
    </div>
  );
}
