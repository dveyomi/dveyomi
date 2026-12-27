import type { IsoDate } from "@/lib/calc";
import type { I18n } from "@/i18n/format";
import { loadBudgetView, loadPendingReview, loadStartsShort } from "./budget";
import { categoriesInUse } from "./budgetEdit";
import { loadDebts } from "./debts";
import { ensureCurrentPeriod } from "./ensurePeriod";
import { loadSavingView } from "./funds";
import { loadRules, loadUpcoming } from "./recurring";
import { loadReviewStatus } from "./review";
import { listTrips, loadTripBanner } from "./trips";
import type { Db, PeriodRow } from "./types";

/**
 * Everything the Budget screen shows, all three tabs. The current budget comes first, on its own: it is
 * renewed if due, which creates the savings prompt and is the budget the rest is about. Then everything
 * else is asked for at once, and what two parts need (recurring payments, the budget waiting for a
 * review, trips) is asked for once. `current` is null with no budget yet: only Saving and Debts show.
 */
export async function loadBudgetHome(supabase: Db, today: IsoDate, i18n: I18n) {
  const row = await ensureCurrentPeriod(supabase, today);
  const pending = row ? loadPendingReview(supabase, today) : undefined;
  const rules = row ? loadRules(supabase) : undefined;
  const [view, saving, debts, current] = await Promise.all([
    loadBudgetView(supabase, today, { row, pending, rules }),
    loadSavingView(supabase, today),
    loadDebts(supabase),
    row ? loadCurrent(supabase, today, i18n, row, pending, rules) : null,
  ]);
  return { view, saving, debts, current };
}

async function loadCurrent(
  supabase: Db,
  today: IsoDate,
  i18n: I18n,
  row: PeriodRow,
  waiting: ReturnType<typeof loadPendingReview> | undefined,
  rules: ReturnType<typeof loadRules> | undefined,
) {
  const all = listTrips(supabase);
  // Trips never overlap, so at most one covers today.
  const covering = all.then((list) => list.find((t) => t.startDate <= today && today <= t.endDate) ?? null);
  const [trips, tripBanner, review, upcoming, inUse, startsShort] = await Promise.all([
    all,
    loadTripBanner(supabase, today, covering),
    loadReviewStatus(supabase, today, i18n, { waiting, currentId: row.id }),
    loadUpcoming(supabase, today, rules, row.start_date),
    categoriesInUse(supabase, row.start_date),
    loadStartsShort(supabase, row.start_date),
  ]);
  return { trips, tripBanner, review, upcoming, inUse, startsShort };
}
