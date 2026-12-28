import { redirect } from "next/navigation";
import { NewTripForm } from "@/components/TripEditor";
import { flagFor } from "@/lib/calc";
import { listTrips } from "@/lib/data/trips";
import { createClient, getUserId } from "@/lib/supabase/server";
import { getToday } from "@/lib/today";
import { isIsoDate } from "@/lib/validation/expense";
import { MAX_PLACE_LENGTH } from "@/lib/validation/trip";

type Param = string | string[] | undefined;
type Params = { place?: Param; start?: Param; end?: Param };

/** New trip (H1-3): ?place=, ?start= and ?end= (from "Start a trip?") fill the form; otherwise the dates wait to be chosen. */
export async function NewTripContent({ searchParams }: { searchParams: Promise<Params> }) {
  if (!(await getUserId())) redirect("/login");
  const [supabase, today, params] = await Promise.all([createClient(), getToday(), searchParams]);
  const trips = await listTrips(supabase);
  const text = (v: Param) => (typeof v === "string" ? v : "");
  const date = (v: Param) => (isIsoDate(v) ? v : "");
  const recentFlags = trips.flatMap((t) => {
    const f = t.flag ?? flagFor(t.name);
    return f ? [f] : [];
  });
  return (
    <NewTripForm
      key={`${text(params.place)}|${date(params.start)}|${date(params.end)}`}
      today={today}
      recentFlags={recentFlags}
      initial={{
        name: "",
        place: text(params.place).slice(0, MAX_PLACE_LENGTH),
        startDate: date(params.start),
        endDate: date(params.end),
      }}
    />
  );
}
