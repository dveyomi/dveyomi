import { getServerI18n } from "@/i18n/server";
import { redirect } from "next/navigation";
import { WithdrawalForm } from "@/components/WithdrawalForm";
import { loadCashView } from "@/lib/data/cash";
import { loadSavingView } from "@/lib/data/funds";
import { listTripMoney, loadTrip } from "@/lib/data/trips";
import { createClient, getUserId } from "@/lib/supabase/server";
import { getToday } from "@/lib/today";

/**
 * Take out cash: today, in the currency of the latest pot (else the home currency). Opened from a trip
 * with no budget (?trip=, H3-14n), Paid from is fixed to the monthly budget (R141).
 */
export async function NewWithdrawalContent({ searchParams }: { searchParams: Promise<{ trip?: string | string[] }> }) {
  if (!(await getUserId())) redirect("/login");
  const [supabase, today, { currency }, params] = await Promise.all([createClient(), getToday(), getServerI18n(), searchParams]);
  const tripId = typeof params.trip === "string" ? params.trip : null;
  const [{ pots }, trips, saving, fromTrip] = await Promise.all([
    loadCashView(supabase),
    listTripMoney(supabase),
    loadSavingView(supabase, today),
    tripId ? loadTrip(supabase, tripId) : Promise.resolve(null),
  ]);
  const fromBudgetOnly = !!fromTrip && !fromTrip.fundId;
  // What is in each trip's pot, for "The trip's money goes to …" (H3-14).
  const tripMoney = trips.map((t) => ({ ...t, balancePence: saving.funds.find((f) => f.id === t.fundId)?.balancePence }));
  return (
    <WithdrawalForm key={tripId ?? ""} id={null} used={false} fromBudgetOnly={fromBudgetOnly} today={today} tripMoney={tripMoney} initial={{ date: today, currency: pots[0]?.currency ?? currency, localAmount: null, homeAmount: null, note: "" }} />
  );
}
