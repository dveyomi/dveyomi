import { createClient } from "@supabase/supabase-js";
import { afterEach, describe, expect, it } from "vitest";
import { datesFrom } from "@/db/testDates";
import { createSignedInUser, deleteUser, type TestUser } from "@/db/testClients";
import { DEFAULT_I18N } from "@/i18n/format";
import { loadBudgetView, loadStartsShort } from "./budget";
import { categoriesInUse } from "./budgetEdit";
import { loadBudgetHome } from "./budgetHome";
import { createCategory } from "./category";
import { loadDebts } from "./debts";
import { loadSavingView } from "./funds";
import { loadUpcoming } from "./recurring";
import { loadReviewStatus } from "./review";
import { createTransaction } from "./transactions";
import { listTrips, loadTripBanner } from "./trips";
import type { Db } from "./types";

// The Budget screen reads everything at once (loadBudgetHome). It must show exactly what the separate
// loaders give, and must not creep back to a request per category or rounds that wait for each other.

const at = datesFrom("2026-12-22");
const TODAY = at("2026-12-22");
const users: TestUser[] = [];
afterEach(async () => {
  await Promise.all(users.splice(0).map((u) => deleteUser(u)));
});
const db = (u: TestUser) => u.client as unknown as Db;
const ok = <T,>({ data, error }: { data: T; error: unknown }): NonNullable<T> => {
  if (error || data === null || data === undefined) throw error ?? new Error("no row");
  return data;
};

/** November waiting for its review, December current (or due, without `december`), a trip on, bills, a fund and a debt. */
async function seed({ december = true } = {}) {
  const u = await createSignedInUser("budget-home");
  users.push(u);
  ok(await u.client.from("profiles").update({ budget_start_day: 1 }).eq("user_id", u.id).select("user_id"));
  const names = ["Grocery", "Gym", "Holiday", "Pets", "Books", "Gifts", "Garden", "Music"];
  const [grocery, gym, holiday] = await Promise.all(names.map((name) => createCategory(db(u), { name, kind: "want" })));
  const [fund] = ok(await u.client.from("funds").insert({ name: "Rainy day", opening_pence: 5000 }).select("id"));
  const [debt] = ok(await u.client.from("debts").insert({ name: "Card", owed_pence: 90000 }).select("id"));
  const periods = [{ start_date: at("2026-11-01"), end_date: at("2026-11-30"), income_pence: 300000, savings_pence: 1000 }];
  if (december) periods.push({ start_date: at("2026-12-01"), end_date: at("2026-12-31"), income_pence: 310000, savings_pence: 2000 });
  const rows = ok(await u.client.from("budget_periods").insert(periods).select("id, start_date").order("start_date"));
  ok(
    await u.client
      .from("allocations")
      .insert([
        { period_id: rows[0].id, category_id: holiday, amount_pence: 10000 },
        ...rows.map((p) => ({ period_id: p.id, category_id: grocery, amount_pence: 40000 })),
      ])
      .select("id"),
  );
  ok(await u.client.from("trips").insert({ name: "Taiwan", start_date: at("2026-12-20"), end_date: at("2026-12-28") }).select("id"));
  const rules = ok(
    await u.client
      .from("recurring_rules")
      .insert([
        { name: "Gym", category_id: gym, anchor_date: at("2026-12-28"), frequency: "monthly", fund_id: null },
        { name: "From fund", category_id: gym, anchor_date: at("2026-12-29"), frequency: "monthly", fund_id: fund.id },
      ])
      .select("id"),
  );
  ok(await u.client.from("recurring_prices").insert(rules.map((r) => ({ rule_id: r.id, effective_from: at("2026-11-01"), amount_pence: 3500 }))).select("id"));
  await createTransaction(db(u), { name: "Tesco", amountPence: 31243, date: at("2026-12-07"), categoryId: grocery });
  await createTransaction(db(u), { name: "Night market", amountPence: 1200, date: at("2026-12-21"), categoryId: grocery });
  await createTransaction(db(u), { name: "Old shop", amountPence: 1000, date: at("2026-11-07"), categoryId: grocery });
  ok(await u.client.from("transactions").insert({ name: "Card payment", amount_pence: 5000, date: at("2026-12-10"), category_id: grocery, debt_id: debt.id }).select("id"));
  return u;
}

/** What Budget showed when each loader read for itself. */
async function separately(client: Db) {
  const view = await loadBudgetView(client, TODAY);
  const [saving, debts] = await Promise.all([loadSavingView(client, TODAY), loadDebts(client)]);
  if (!view.summary) return { view, saving, debts, current: null };
  return {
    view,
    saving,
    debts,
    current: {
      trips: await listTrips(client),
      tripBanner: await loadTripBanner(client, TODAY),
      review: await loadReviewStatus(client, TODAY, DEFAULT_I18N),
      upcoming: await loadUpcoming(client, TODAY),
      inUse: await categoriesInUse(client, view.period.start),
      startsShort: await loadStartsShort(client, view.period.start),
    },
  };
}

/** The user's client, noting each request's start and end. */
async function counting(u: TestUser) {
  const { data } = await u.client.auth.getSession();
  const seen: { path: string; from: number; to: number }[] = [];
  let clock = 0;
  const { supabaseUrl, supabaseKey } = u.client as unknown as { supabaseUrl: string; supabaseKey: string };
  const client = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      headers: { Authorization: `Bearer ${data.session!.access_token}` },
      fetch: async (input, init) => {
        const entry = { path: new URL(String(input)).pathname, from: clock++, to: Infinity };
        seen.push(entry);
        const res = await fetch(input, init);
        // Long enough that every request a round starts has started before the first one ends.
        await new Promise((r) => setTimeout(r, 150));
        entry.to = clock++;
        return res;
      },
    },
  }) as unknown as Db;
  /** The most requests that had to wait for one another, in a row. */
  const rounds = () => {
    const depth: number[] = [];
    seen.forEach((e, i) => (depth[i] = 1 + Math.max(0, ...seen.slice(0, i).map((x, j) => (x.to < e.from ? depth[j] : 0)))));
    return Math.max(...depth);
  };
  return { client, seen, rounds };
}

describe("loadBudgetHome", () => {
  it("gives exactly what the separate loaders give, with a review waiting, a trip on, bills, a fund and a debt", async () => {
    const u = await seed();
    const home = await loadBudgetHome(db(u), TODAY, DEFAULT_I18N);
    expect(home).toEqual(await separately(db(u)));
    // The seed really exercises each part.
    expect(home.view.pendingLeftoverPence).not.toBe(0);
    expect(home.current!.review.pending).not.toBeNull();
    expect(home.current!.tripBanner!.spentPence).toBe(1200);
    expect(home.current!.upcoming.due).toHaveLength(2);
    expect(home.current!.inUse.size).toBe(3);
  });

  it("starts the new budget first when one is due, and everything it shows is the new budget's", async () => {
    const u = await seed({ december: false });
    const home = await loadBudgetHome(db(u), TODAY, DEFAULT_I18N);
    expect(home.view.period.start).toBe(at("2026-12-01"));
    expect(home.saving.waiting.map((w) => w.start)).toContain(at("2026-12-01"));
    expect(home).toEqual(await separately(db(u)));
  });

  it("with no budget yet, still gives Saving and Debts", async () => {
    const u = await createSignedInUser("budget-home-none");
    users.push(u);
    const home = await loadBudgetHome(db(u), TODAY, DEFAULT_I18N);
    expect(home.current).toBeNull();
    expect(home).toEqual(await separately(db(u)));
  });

  it("asks once for what several parts need: no request per category, and three rounds at most", async () => {
    const u = await seed();
    const { client, seen, rounds } = await counting(u);
    await loadBudgetHome(client, TODAY, DEFAULT_I18N);
    const times = (table: string) => seen.filter((e) => e.path.endsWith(`/${table}`)).length;
    expect(times("recurring_rules")).toBeLessThanOrEqual(2);
    expect(times("categories")).toBe(2);
    expect(seen.length).toBeLessThanOrEqual(31);
    // The budget; then everything about it; then the waiting budget's own spending.
    expect(rounds()).toBeLessThanOrEqual(3);
  });
});
