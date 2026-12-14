import { expect, test } from "@playwright/test";
import type { SupabaseClient } from "@supabase/supabase-js";
import { adminClient, localStack, STACK_MISSING, type SeededUser } from "../session";
import { seedExistingUser, seedNewUser } from "./seed";

// The audit's sample data must reproduce the boards' own numbers, or the side-by-side pairs mislead.
const stack = localStack();
let admin: SupabaseClient;
let existing: SeededUser | undefined;
let fresh: SeededUser | undefined;

test.beforeAll(async () => {
  test.skip(stack === null, STACK_MISSING);
  admin = adminClient(stack!);
  existing = await seedExistingUser(stack!, admin);
  fresh = await seedNewUser(stack!, admin);
});

test.afterAll(async () => {
  for (const u of [existing, fresh]) if (u) await admin.auth.admin.deleteUser(u.id);
});

test("the existing user's Trips list shows Taiwan on day 10 of 43", async ({ page, baseURL }) => {
  await page.context().addCookies(existing!.cookies.map((c) => ({ ...c, url: baseURL! })));
  await page.goto("/expenses/trips");
  await expect(page.getByText("Day 10 of 43")).toBeVisible();
});

test("the existing user's Taiwan spending adds up to the board's £312.40, £112.24 of it cash", async () => {
  const trip = await admin.from("trips").select("start_date,end_date").eq("user_id", existing!.id).eq("name", "Taiwan").single();
  const rows = await admin
    .from("transactions")
    .select("amount_pence,paid_with")
    .eq("user_id", existing!.id)
    .gte("date", trip.data!.start_date)
    .lte("date", trip.data!.end_date);
  const total = rows.data!.reduce((sum, r) => sum + r.amount_pence, 0);
  const cash = rows.data!.filter((r) => r.paid_with === "cash").reduce((sum, r) => sum + r.amount_pence, 0);
  expect({ total, cash }).toEqual({ total: 31240, cash: 11224 });
});

test("the existing user's Saving tab lists the board's funds", async ({ page, baseURL }) => {
  await page.context().addCookies(existing!.cookies.map((c) => ({ ...c, url: baseURL! })));
  await page.goto("/budget?tab=saving");
  await expect(page.getByText("Emergency savings").first()).toBeVisible();
});

test("the new user lands on onboarding", async ({ page, baseURL }) => {
  await page.context().addCookies(fresh!.cookies.map((c) => ({ ...c, url: baseURL! })));
  await page.goto("/budget");
  await expect(page).toHaveURL(/onboarding/);
});
