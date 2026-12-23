import { redirect } from "next/navigation";
import { RecurringScreen } from "@/components/RecurringScreen";
import { loadPaymentOptions, loadRecurringView, loadUpcoming } from "@/lib/data/recurring";
import { createClient, getUserId } from "@/lib/supabase/server";
import { getToday } from "@/lib/today";

/** Recurring payments: Upcoming and All, or suggestions to add the first one. ?tab=all opens All. */
export async function RecurringContent({ tab }: { tab: Promise<"upcoming" | "all"> }) {
  if (!(await getUserId())) redirect("/login");
  const [supabase, today, initialTab] = await Promise.all([createClient(), getToday(), tab]);
  const [{ rules }, upcoming, { categories }] = await Promise.all([loadRecurringView(supabase, today), loadUpcoming(supabase, today), loadPaymentOptions(supabase)]);
  return <RecurringScreen upcoming={upcoming} rules={rules} today={today} categories={categories} initialTab={initialTab} />;
}
