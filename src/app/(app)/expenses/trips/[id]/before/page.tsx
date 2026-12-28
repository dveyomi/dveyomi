import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { PaidBeforeLoading } from "@/components/tripsLoading";
import { PaidBeforePicker } from "@/components/PaidBeforePicker";
import { flagFor } from "@/lib/calc";
import { loadPaidBeforeChoices, loadTrip } from "@/lib/data/trips";
import { createClient, getUserId } from "@/lib/supabase/server";
import { addPaidBeforeAction } from "../../actions";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.paidBefore.title) };
}

async function BeforeContent({ params }: { params: Promise<{ id: string }> }) {
  if (!(await getUserId())) redirect("/login");
  const [supabase, { id }] = await Promise.all([createClient(), params]);
  const trip = await loadTrip(supabase, id);
  if (!trip) notFound();
  const [choices, categories] = await Promise.all([loadPaidBeforeChoices(supabase, trip.id), supabase.from("categories").select("id, name, colour").order("name")]);
  if (categories.error) throw categories.error;
  return (
    <PaidBeforePicker
      key={trip.id}
      trip={{ id: trip.id, name: trip.name, flag: trip.flag ?? flagFor(trip.name), startDate: trip.startDate }}
      choices={choices}
      categories={categories.data}
      add={addPaidBeforeAction}
    />
  );
}

/** Paid before the trip (H4-11, R139): tick expenses already in the app from before the trip and add them to it. */
export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <div className="mx-auto flex w-full max-w-phone flex-col px-4 pt-4 md:py-8">
      <Suspense fallback={<PaidBeforeLoading />}>
        <BeforeContent params={params} />
      </Suspense>
    </div>
  );
}
