import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { TripCashLoading } from "@/components/cashLoading";
import { ScreenHeader } from "@/components/ds";
import { TripCashQuestion } from "@/components/TripCashQuestion";
import { formatLocal } from "@/lib/cashCurrency";
import { loadTrip, loadTripCash } from "@/lib/data/trips";
import { createClient, getUserId } from "@/lib/supabase/server";
import { getToday } from "@/lib/today";
import { answerTripCashAction } from "../../actions";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.tripEnd.cashTitle) };
}

type Query = { currency?: string | string[] };

/**
 * H4-8: what happened to the trip's own cash left in one currency (?currency=TWD, else the one holding the
 * most). Only once the trip has ended and while that currency's cash hasn't been answered for.
 */
async function CashContent({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Query> }) {
  if (!(await getUserId())) redirect("/login");
  const [supabase, today, { id }, { m, locale }, query] = await Promise.all([createClient(), getToday(), params, getServerI18n(), searchParams]);
  const trip = await loadTrip(supabase, id);
  if (!trip) notFound();
  const back = `/expenses/trips/${trip.id}`;
  if (today <= trip.endDate) redirect(back);
  const cash = await loadTripCash(supabase, trip.id);
  const pot = typeof query.currency === "string" ? cash.find((c) => c.currency === query.currency) : cash[0];
  if (!pot) redirect(back);
  return (
    <>
      <ScreenHeader kind="back" title={m.tripEnd.cashTitle} backHref={back} />
      <TripCashQuestion
        tripId={trip.id}
        tripName={trip.name}
        endDate={trip.endDate}
        currency={pot.currency}
        localText={formatLocal(pot.leftLocal, pot.currency, locale)}
        homePence={pot.leftHomePence}
        answer={answerTripCashAction}
      />
    </>
  );
}

export default function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Query> }) {
  return (
    <div className="mx-auto flex w-full max-w-phone flex-col gap-4 px-4 py-4 md:py-8">
      <Suspense fallback={<TripCashLoading />}>
        <CashContent params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
