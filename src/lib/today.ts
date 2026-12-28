import { cookies } from "next/headers";
import { connection } from "next/server";
import { todayIn, type IsoDate } from "@/lib/calc";
import { shiftedNow, TEST_TODAY_COOKIE, testClockOn, testTodayFrom } from "@/lib/clock";
import { getProfile } from "@/lib/supabase/server";
import { DEFAULT_TIMEZONE, TZ_COOKIE, isTimeZone } from "@/lib/timezone";

type ZoneSources = { tzCookie: string | null | undefined; profileTimezone: string | null | undefined };

/** The user's zone: the device zone from the `tz` cookie, else the profile's, else Europe/London. Invalid zones are skipped. */
export function resolveZone({ tzCookie, profileTimezone }: ZoneSources): string {
  return isTimeZone(tzCookie) ? tzCookie : isTimeZone(profileTimezone) ? profileTimezone : DEFAULT_TIMEZONE;
}

/** Today's calendar date for the user, in resolveZone's zone. */
export function resolveToday({ now, ...sources }: ZoneSources & { now: Date }): IsoDate {
  return todayIn(resolveZone(sources), now);
}

/** The signed-in user's zone (see resolveZone). Reads request data, so call it inside a Suspense boundary. */
export async function getTimeZone(): Promise<string> {
  await connection();
  const tzCookie = (await cookies()).get(TZ_COOKIE)?.value;
  const profileTimezone = isTimeZone(tzCookie) ? null : (await getProfile())?.timezone;
  return resolveZone({ tzCookie, profileTimezone });
}

/** The request's test-clock date (src/lib/clock.ts), or null; the cookie isn't even read while the clock is off. */
async function requestTestToday(): Promise<IsoDate | null> {
  if (!testClockOn()) return null;
  return testTodayFrom((await cookies()).get(TEST_TODAY_COOKIE)?.value);
}

/**
 * Today's date for the signed-in user. Reads request data, so call it inside a Suspense boundary.
 * In the e2e audit only, the test clock's date (src/lib/clock.ts); the real date everywhere else.
 */
export async function getToday(): Promise<IsoDate> {
  const zone = await getTimeZone();
  return (await requestTestToday()) ?? todayIn(zone, new Date());
}

/**
 * "Now" for server code that works dates out from a moment (recurring payments): the real time, or in the
 * e2e audit the same time of day on the test clock's date. Timestamps that only record when something
 * happened (created_at, dismissed_at) keep the real time.
 */
export async function getNow(): Promise<Date> {
  const zone = await getTimeZone();
  return shiftedNow(new Date(), zone, await requestTestToday());
}
