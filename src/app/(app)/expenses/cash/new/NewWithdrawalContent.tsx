import { getServerI18n } from "@/i18n/server";
import { redirect } from "next/navigation";
import { WithdrawalForm } from "@/components/WithdrawalForm";
import { loadCashView } from "@/lib/data/cash";
import { listTripMoney } from "@/lib/data/trips";
import { createClient, getUserId } from "@/lib/supabase/server";
import { getToday } from "@/lib/today";

/** Take out cash: today, in the currency of the latest pot (else the home currency). */
export async function NewWithdrawalContent() {
  if (!(await getUserId())) redirect("/login");
  const [supabase, today, { currency }] = await Promise.all([createClient(), getToday(), getServerI18n()]);
  const [{ pots }, tripMoney] = await Promise.all([loadCashView(supabase), listTripMoney(supabase)]);
  return (
    <WithdrawalForm id={null} used={false} today={today} tripMoney={tripMoney} initial={{ date: today, currency: pots[0]?.currency ?? currency, localAmount: null, homeAmount: null, note: "" }} />
  );
}
