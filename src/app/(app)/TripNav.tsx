import { BottomNav } from "@/components/ds";
import { tripCovering } from "@/lib/data/trips";
import { createClient, getUserId } from "@/lib/supabase/server";
import { getToday } from "@/lib/today";

/** The nav, with today's trip (if any) so the + menu says "Add to Taiwan trip". */
export async function TripNav() {
  let trip: string | null = null;
  try {
    if (await getUserId()) {
      const [supabase, today] = await Promise.all([createClient(), getToday()]);
      trip = (await tripCovering(supabase, today))?.name ?? null;
    }
  } catch {
    trip = null;
  }
  return <BottomNav trip={trip} />;
}
