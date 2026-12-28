import { isLocalStackUrl } from "@/db/localStack";
import { addDays, daysBetween, todayIn, type IsoDate } from "@/lib/calc/dates";

/**
 * The test clock, for the e2e design audit only. Each board's scenario (e2e/audit/scenarios.ts) can set a
 * `test-today` cookie, and the app then treats that date as today. It is read only when the Playwright web
 * server turns on TEST_CLOCK_FLAG and the app talks to a local Supabase stack, so it can't be set in
 * production: a hosted project's URL turns it off whatever the environment says.
 * The app reads it through getToday()/getNow() (src/lib/today.ts); this module has no request code, so the
 * e2e audit can import its names.
 */
export const TEST_CLOCK_FLAG = "E2E_TEST_CLOCK";
export const TEST_TODAY_COOKIE = "test-today";

type Env = Record<string, string | undefined>;

/** Whether the test clock may be read at all. */
export function testClockOn(env: Env = process.env): boolean {
  return env[TEST_CLOCK_FLAG] === "1" && isLocalStackUrl(env.NEXT_PUBLIC_SUPABASE_URL);
}

/** The test date a `test-today` cookie holds, or null: always null while the clock is off. */
export function testTodayFrom(cookie: string | undefined, env: Env = process.env): IsoDate | null {
  if (!testClockOn(env)) return null;
  return typeof cookie === "string" && /^\d{4}-\d{2}-\d{2}$/.test(cookie) && addDays(cookie, 0) === cookie ? cookie : null;
}

/** `realNow` moved by whole days so that it falls on `today` in `zone` (the time of day kept); unchanged for null. */
export function shiftedNow(realNow: Date, zone: string, today: IsoDate | null): Date {
  if (!today) return realNow;
  const shift = daysBetween(todayIn(zone, realNow), today);
  let moved = new Date(realNow.getTime() + shift * 86_400_000);
  // Across a clock change a whole day of milliseconds can miss the date by an hour: step back onto it.
  for (let i = 0; i < 2 && todayIn(zone, moved) !== today; i++) {
    moved = new Date(moved.getTime() + (todayIn(zone, moved) < today ? 1 : -1) * 3_600_000);
  }
  return moved;
}
