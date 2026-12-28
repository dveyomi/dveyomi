import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The test clock: the e2e audit sets a `test-today` cookie per board, and the app reads it only when the
// Playwright web server's flag is on and the app talks to a local Supabase stack. Never in production.
const jar = new Map<string, string>();
const cookieReads = vi.fn();
vi.mock("next/headers", () => ({
  cookies: async () => {
    cookieReads();
    return { get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)! } : undefined) };
  },
}));
vi.mock("next/server", () => ({ connection: async () => undefined }));
vi.mock("@/lib/supabase/server", () => ({ getProfile: async () => ({ timezone: "Europe/London" }) }));

import { todayIn } from "@/lib/calc";
import { shiftedNow, TEST_CLOCK_FLAG, TEST_TODAY_COOKIE, testClockOn } from "./clock";
import { getNow, getToday } from "./today";

const LOCAL = "http://127.0.0.1:54321";
const WRITTEN_ON = "2031-02-03"; // a date the real clock is never on while this test runs

beforeEach(() => {
  jar.clear();
  cookieReads.mockReset();
  jar.set("tz", "Europe/London");
  jar.set(TEST_TODAY_COOKIE, WRITTEN_ON);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("the test clock", () => {
  it("is off unless the flag is on and the app uses a local Supabase stack", () => {
    expect(testClockOn({})).toBe(false);
    expect(testClockOn({ NEXT_PUBLIC_SUPABASE_URL: LOCAL })).toBe(false);
    expect(testClockOn({ [TEST_CLOCK_FLAG]: "1", NEXT_PUBLIC_SUPABASE_URL: "https://abc.supabase.co" })).toBe(false);
    expect(testClockOn({ [TEST_CLOCK_FLAG]: "true", NEXT_PUBLIC_SUPABASE_URL: LOCAL })).toBe(false);
    expect(testClockOn({ [TEST_CLOCK_FLAG]: "1", NEXT_PUBLIC_SUPABASE_URL: LOCAL })).toBe(true);
  });

  it("ignores a test-today cookie without the flag: today and now are the real ones", async () => {
    vi.stubEnv(TEST_CLOCK_FLAG, "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", LOCAL);
    const before = new Date();
    expect(await getToday()).toBe(todayIn("Europe/London", new Date()));
    const now = await getNow();
    expect(now.getTime()).toBeGreaterThanOrEqual(before.getTime());
    expect(now.getTime()).toBeLessThanOrEqual(Date.now());
  });

  it("ignores a test-today cookie with the flag but a hosted Supabase project", async () => {
    vi.stubEnv(TEST_CLOCK_FLAG, "1");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://abc.supabase.co");
    expect(await getToday()).toBe(todayIn("Europe/London", new Date()));
  });

  it("reads today from the cookie with the flag and a local stack, and moves now by whole days", async () => {
    vi.stubEnv(TEST_CLOCK_FLAG, "1");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", LOCAL);
    expect(await getToday()).toBe(WRITTEN_ON);
    expect(todayIn("Europe/London", await getNow())).toBe(WRITTEN_ON);
  });

  it("ignores a cookie that isn't a real date", async () => {
    vi.stubEnv(TEST_CLOCK_FLAG, "1");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", LOCAL);
    jar.set(TEST_TODAY_COOKIE, "2031-02-30");
    expect(await getToday()).toBe(todayIn("Europe/London", new Date()));
  });

  it("shiftedNow keeps the time of day and lands on the date in the zone", () => {
    const real = new Date("2026-12-15T23:30:00Z"); // 16 Dec 07:30 in Taipei
    const moved = shiftedNow(real, "Asia/Taipei", "2026-12-20");
    expect(todayIn("Asia/Taipei", moved)).toBe("2026-12-20");
    expect(moved.getUTCHours() * 60 + moved.getUTCMinutes()).toBe(23 * 60 + 30);
    expect(shiftedNow(real, "Asia/Taipei", null)).toBe(real);
  });

  it("shiftedNow lands on the date across a clock change", () => {
    const real = new Date("2026-03-28T23:30:00Z"); // 28 Mar 23:30 in London, the night before summer time
    expect(todayIn("Europe/London", shiftedNow(real, "Europe/London", "2026-04-02"))).toBe("2026-04-02");
    const autumn = new Date("2026-10-25T00:30:00Z"); // 25 Oct 01:30 BST
    expect(todayIn("Europe/London", shiftedNow(autumn, "Europe/London", "2026-10-20"))).toBe("2026-10-20");
  });
});
