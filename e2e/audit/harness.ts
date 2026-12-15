import type { Page } from "@playwright/test";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { SeededUser, Stack } from "../session";
import type { Shot } from "./shots";
import { seedExistingUser, seedNewUser } from "./seed";

// What the capture and the side-by-side share: the two seeded users, the ids a shot's path can use,
// and the steps that put the page in a shot's state in one theme and language.

export type Audit = { admin: SupabaseClient; existing: SeededUser; fresh: SeededUser; ids: Record<string, string> };

export type Variant = { suffix: string; theme: "light" | "dark"; locale: "en-GB" | "zh-TW" };

export async function seedAudit(stack: Stack, admin: SupabaseClient): Promise<Audit> {
  const existing = await seedExistingUser(stack, admin);
  const fresh = await seedNewUser(stack, admin);
  const one = async (table: string, name: string) =>
    ((await admin.from(table).select("id").eq("user_id", existing.id).eq("name", name).limit(1).single()).data as { id: string }).id;
  const ids = {
    fundEmergency: await one("funds", "Emergency savings"),
    debtCard: await one("debts", "Credit card"),
    tripTaiwan: await one("trips", "Taiwan"),
    tripJapan: await one("trips", "Japan"),
    tripParis: await one("trips", "Paris"),
    txnTrip: await one("transactions", "7-Eleven"),
    txnHome: await one("transactions", "Waitrose"),
    catGrocery: await one("categories", "Grocery"),
    catEating: await one("categories", "Eating out & Socialising"),
  };
  return { admin, existing, fresh, ids };
}

export async function dropAudit(a: Partial<Audit>): Promise<void> {
  for (const u of [a.existing, a.fresh]) if (u && a.admin) await a.admin.auth.admin.deleteUser(u.id);
}

/** Opens the shot's screen as its user, in the variant's theme and language. Returns what went wrong in its steps, if anything. */
export async function openShot(page: Page, baseURL: string, a: Audit, s: Shot, v: Variant): Promise<string | null> {
  const who = s.who ?? "existing";
  const user = who === "existing" ? a.existing : who === "new" ? a.fresh : null;
  await page.context().clearCookies();
  if (user) {
    await a.admin.from("profiles").update({ language: v.locale }).eq("user_id", user.id);
    await page.context().addCookies(user.cookies.map((c) => ({ ...c, url: baseURL })));
  }
  await page.context().addCookies([
    { name: "theme", value: v.theme, url: baseURL },
    { name: "locale", value: v.locale, url: baseURL },
  ]);
  const path = typeof s.path === "function" ? s.path(a.ids) : s.path!;
  await page.goto(path, { timeout: 30_000 });
  await page.waitForLoadState("networkidle");
  if (!s.steps) return null;
  try {
    await s.steps(page);
    await page.waitForTimeout(500);
    return null;
  } catch (e) {
    const lines = (e as Error).message.split("\n").map((l) => l.trim());
    const waiting = lines.find((l) => l.startsWith("- waiting for"));
    return `${v.suffix || "light"}: ${lines[0]}${waiting ? ` ${waiting.replace(/^- /, "")}` : ""}`;
  }
}

export async function resetLanguage(a: Audit, s: Shot): Promise<void> {
  const user = (s.who ?? "existing") === "existing" ? a.existing : (s.who ?? "existing") === "new" ? a.fresh : null;
  if (user) await a.admin.from("profiles").update({ language: "en-GB" }).eq("user_id", user.id);
}
