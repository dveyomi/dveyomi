import { getServerI18n } from "@/i18n/server";
import { redirect } from "next/navigation";
import { WithdrawalForm } from "@/components/WithdrawalForm";
import { loadCashView } from "@/lib/data/cash";
import { loadSavingView } from "@/lib/data/funds";
import { listTripMoney } from "@/lib/data/trips";
import { createClient, getUserId } from "@/lib/supabase/server";
import { getToday } from "@/lib/today";

/** Take out cash: today, in the currency of the latest pot (else the home currency). */
export async function NewWithdrawalContent() {
  if (!(await getUserId())) redirect("/login");
  const [supabase, today, { currency }] = await Promise.all([createClient(), getToday(), getServerI18n()]);
  const [{ pots }, trips, saving] = await Promise.all([loadCashView(supabase), listTripMoney(supabase), loadSavingView(supabase, today)]);
  // What is in each trip's pot, for "The trip's money goes to …" (H3-14).
  const tripMoney = trips.map((t) => ({ ...t, balancePence: saving.funds.find((f) => f.id === t.fundId)?.balancePence }));
  return (
    <WithdrawalForm id={null} used={false} today={today} tripMoney={tripMoney} initial={{ date: today, currency: pots[0]?.currency ?? currency, localAmount: null, homeAmount: null, note: "" }} />
  );
}
