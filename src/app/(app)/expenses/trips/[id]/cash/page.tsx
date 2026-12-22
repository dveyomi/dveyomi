import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ScreenHeader } from "@/components/ds";
import { TripCashQuestion } from "@/components/TripCashQuestion";
import { formatLocal } from "@/lib/cashCurrency";
import { loadCashView } from "@/lib/data/cash";
import { loadTrip, loadTripEnding, tripTransactions } from "@/lib/data/trips";
import { createClient, getUserId } from "@/lib/supabase/server";
import { getToday } from "@/lib/today";
import { answerTripCashAction } from "../../actions";
import { tripCashPot } from "../../totals";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.tripEnd.cashTitle) };
}

/** H4-8: what happened to the cash left after a trip. Only once the trip has ended and while there's cash to answer for. */
async function CashContent({ params }: { params: Promise<{ id: string }> }) {
  if (!(await getUserId())) redirect("/login");
  const [supabase, today, { id }, { m, locale }] = await Promise.all([createClient(), getToday(), params, getServerI18n()]);
  const trip = await loadTrip(supabase, id);
  if (!trip) notFound();
  const back = `/expenses/trips/${trip.id}`;
  if (today <= trip.endDate) redirect(back);
  const [cash, ending, txns] = await Promise.all([loadCashView(supabase), loadTripEnding(supabase, trip.id), tripTransactions(supabase, trip.id)]);
  if (ending.cash) redirect(back);
  const pot = tripCashPot(cash.pots, txns, trip.fundId);
  if (!pot || pot.leftLocal <= 0) redirect(back);
  return (
    <>
      <ScreenHeader kind="back" title={m.tripEnd.cashTitle} backHref={back} />
      <TripCashQuestion
        tripId={trip.id}
        tripName={trip.name}
        endDate={trip.endDate}
        currency={pot.currency}
        localText={formatLocal(pot.leftLocal, pot.currency, locale)}
        homePence={pot.leftHome}
        answer={answerTripCashAction}
      />
    </>
  );
}

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <div className="mx-auto flex w-full max-w-phone flex-col gap-4 px-4 py-4 md:py-8">
      <Suspense fallback={null}>
        <CashContent params={params} />
      </Suspense>
    </div>
  );
}
