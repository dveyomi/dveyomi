import type { Page } from "@playwright/test";
import type { SupabaseClient } from "@supabase/supabase-js";
import { TEST_TODAY_COOKIE } from "../../src/lib/clock";
import type { SeededUser, Stack } from "../session";
import { scenarioFor, type AccountName } from "./scenarios";
import {
  idsOf,
  iso,
  seedEndedBudget,
  seedExistingUser,
  seedAutoAdded,
  seedGridEdges,
  seedNewUser,
  seedNoCategories,
  seedOverBudget,
  seedCategoryOver,
  seedNothingEntered,
  seedMovedPayday,
  seedRepeatPayer,
  seedSkippedSetup,
  seedTripEnded,
  seedTripAnswered,
  seedTripComing,
  seedTripLong,
  seedTripShapes,
  seedTripSpentMore,
  seedTripStops,
  seedTripTracking,
  type Seeded,
} from "./seed";
import type { Shot } from "./shots";

// What the capture and the side-by-side share: the audit accounts (seeded once each, only when a board
// asks for them), and the steps that open a shot's screen as its account in one theme and language.

export type Audit = { admin: SupabaseClient; accounts: Partial<Record<AccountName, Seeded>> };

export type Variant = { suffix: string; theme: "light" | "dark"; locale: "en-GB" | "zh-TW" };

const seeds: Record<AccountName, ((stack: Stack, admin: SupabaseClient) => Promise<SeededUser>) | null> = {
  "signed-out": null,
  "new-user": seedNewUser,
  "skipped-setup": seedSkippedSetup,
  "no-categories": seedNoCategories,
  "mid-budget": seedExistingUser,
  "ended-budget": (stack, admin) => seedEndedBudget(stack, admin, { reviewed: false }),
  "reviewed-budget": (stack, admin) => seedEndedBudget(stack, admin, { reviewed: true }),
  "over-budget": (stack, admin) => seedOverBudget(stack, admin),
  "part-cover": (stack, admin) => seedOverBudget(stack, admin, undefined, "part"),
  "nothing-to-cover": (stack, admin) => seedOverBudget(stack, admin, undefined, "none"),
  "category-over": (stack, admin) => seedCategoryOver(stack, admin),
  "starts-short": (stack, admin) => seedEndedBudget(stack, admin, { reviewed: true, overspent: true }),
  "saved-last-budget": (stack, admin) => seedEndedBudget(stack, admin, { reviewed: true, savedPence: 5000 }),
  "nothing-entered": (stack, admin) => seedNothingEntered(stack, admin),
  "moved-payday": (stack, admin) => seedMovedPayday(stack, admin),
  "trip-ended": seedTripEnded,
  "repeat-payer": seedRepeatPayer,
  "grid-edges": seedGridEdges,
  "auto-added": seedAutoAdded,
  "trip-shapes": seedTripShapes,
  "trip-stops": seedTripStops,
  "trip-long": seedTripLong,
  "trip-tracking": seedTripTracking,
  "trip-coming": seedTripComing,
  "trip-low": (stack, admin) => seedTripSpentMore(stack, admin, "low"),
  "trip-over": (stack, admin) => seedTripSpentMore(stack, admin, "over"),
  "trip-answered": seedTripAnswered,
};

/** The accounts these shots are shown as. */
export const accountsFor = (shots: Shot[]): AccountName[] => [...new Set(shots.map((s) => scenarioFor(s.board).account))];

type Seeds = Partial<Record<AccountName, ((stack: Stack, admin: SupabaseClient) => Promise<SeededUser>) | null>>;

/** Seeds the named accounts, each once. If one fails, the ones already made are deleted before it throws. */
export async function seedAudit(stack: Stack, admin: SupabaseClient, names: AccountName[], using: Seeds = seeds): Promise<Audit> {
  const a: Audit = { admin, accounts: {} };
  try {
    for (const name of new Set(names)) {
      const seed = using[name];
      a.accounts[name] = { user: seed ? await seed(stack, admin) : null, ids: {} };
    }
    for (const s of Object.values(a.accounts)) if (s?.user) s.ids = await idsOf(admin, s.user.id);
  } catch (e) {
    await dropAudit(a);
    throw e;
  }
  return a;
}

export async function dropAudit(a: Partial<Audit>): Promise<void> {
  if (!a.admin || !a.accounts) return;
  for (const s of Object.values(a.accounts)) if (s?.user) await a.admin.auth.admin.deleteUser(s.user.id);
}

const accountOf = (a: Audit, s: Shot): Seeded => {
  const name = scenarioFor(s.board).account;
  const seeded = a.accounts[name];
  if (!seeded) throw new Error(`The ${name} account wasn't seeded for ${s.board || s.title}`);
  return seeded;
};

/** Opens the shot's screen as its account, in the variant's theme and language. Returns what went wrong in its steps, if anything. */
export async function openShot(page: Page, baseURL: string, a: Audit, s: Shot, v: Variant): Promise<string | null> {
  const { user, ids } = accountOf(a, s);
  const { clock } = scenarioFor(s.board);
  await page.unrouteAll({ behavior: "ignoreErrors" }); // a skeleton's held request (shots.ts whileLoading)
  await page.context().clearCookies();
  if (user) {
    await a.admin.from("profiles").update({ language: v.locale }).eq("user_id", user.id);
    await page.context().addCookies(user.cookies.map((c) => ({ ...c, url: baseURL })));
  }
  await page.context().addCookies([
    { name: "theme", value: v.theme, url: baseURL },
    { name: "locale", value: v.locale, url: baseURL },
    ...(clock === undefined ? [] : [{ name: TEST_TODAY_COOKIE, value: iso(clock), url: baseURL }]),
  ]);
  const path = typeof s.path === "function" ? s.path(ids) : s.path!;
  await page.goto(path, { timeout: 30_000 });
  await page.waitForLoadState("networkidle");
  if (!s.steps) return null;
  try {
    await s.steps(page);
    await page.waitForTimeout(500);
    return null;
  } catch (e) {
    const lines = (e as Error).message.split("\n").map((l) => l.trim());
    const waiting = lines.find((l) => l.includes("waiting for"));
    return `${v.suffix || "light"}: ${lines[0]}${waiting ? ` ${waiting.replace(/^.*?waiting for/, "waiting for")}` : ""}`;
  }
}

/** Puts back what a shot's steps wrote (its `after`), for the account it was shown as. */
export async function afterShot(a: Audit, s: Shot): Promise<void> {
  const { user } = accountOf(a, s);
  if (s.after && user) await s.after({ admin: a.admin, userId: user.id });
}

export async function resetLanguage(a: Audit, s: Shot): Promise<void> {
  const { user } = accountOf(a, s);
  if (user) await a.admin.from("profiles").update({ language: "en-GB" }).eq("user_id", user.id);
}

/**
 * Waits until nothing on the page is still arriving: every finite animation or transition of a second or less
 * (a toast's spring, a sheet's slide, the check drawing in) has finished. Long or endless ones (a toast's
 * time-left line, a skeleton's sweep) are left running. Gives up after 3 s.
 */
export async function settle(page: Page): Promise<void> {
  await page
    .waitForFunction(
      () =>
        document.getAnimations().every((a) => {
          const t = a.effect?.getComputedTiming();
          if (!t || t.iterations === Infinity || Number(t.duration) > 1_000) return true;
          return a.playState !== "running" && !a.pending;
        }),
      undefined,
      { timeout: 3_000, polling: 100 },
    )
    .catch(() => undefined);
}

/**
 * The whole screen at 390 wide, as a board draws it: the viewport grows to the page's height, so the nav, a
 * toast or a sheet's buttons sit at the bottom of the image where the board has them (a full-page capture
 * leaves them where the first screen ended, over the list). Waits for the page to settle first and after
 * the resize, then puts the phone's height back.
 */
export async function shoot(page: Page): Promise<Buffer> {
  await settle(page);
  const size = page.viewportSize() ?? { width: 390, height: 844 };
  const height = await page.evaluate(() => Math.max(document.documentElement.scrollHeight, document.body.scrollHeight));
  if (height > size.height) {
    await page.setViewportSize({ width: size.width, height });
    await page.waitForTimeout(150);
    await settle(page);
  }
  try {
    return await page.screenshot();
  } finally {
    if (height > size.height) await page.setViewportSize(size);
  }
}
