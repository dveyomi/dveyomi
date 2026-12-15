import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { seedSignedInUser, type SeededUser, type Stack } from "../session";

// Look-alike data for the design audit: the boards' own sample numbers, placed around the
// real today so every screen can be compared with its board like for like. The boards are
// drawn on 13 Dec, inside the budget 24 Nov – 23 Dec, on day 10 of the Taiwan trip 4 Dec – 15 Jan.

export const iso = (daysFromToday: number) => new Date(Date.now() + daysFromToday * 86_400_000).toISOString().slice(0, 10);

/** The board's dates as offsets from today (13 Dec on the boards). */
export const boardDays = {
  budgetStart: -19, // 24 Nov
  budgetEnd: 10, // 23 Dec
  taiwanStart: -9, // 4 Dec
  taiwanEnd: 33, // 15 Jan
  japanStart: 112, // 4 Apr
  japanEnd: 126, // 18 Apr
} as const;

/** A signed-in Supabase client for a seeded user (the session cookies @supabase/ssr wrote). */
export async function clientFor(stack: Stack, u: SeededUser): Promise<SupabaseClient> {
  const client = createClient(stack.url, stack.anonKey, { auth: { persistSession: false } });
  const token = JSON.parse(Buffer.from(u.cookies.map((c) => c.value).join("").replace(/^base64-/, ""), "base64").toString());
  const set = await client.auth.setSession({ access_token: token.access_token, refresh_token: token.refresh_token });
  if (set.error) throw set.error;
  return client;
}

const must = <T>(r: { data: T; error: unknown }): T => {
  if (r.error) throw r.error;
  return r.data;
};

/** Signed up, onboarding not done: the empty states a new user meets. */
export async function seedNewUser(stack: Stack, admin: SupabaseClient): Promise<SeededUser> {
  return seedSignedInUser(stack, admin);
}

/** Months of data matching the boards: budget, funds, debts 14–14f, recurring 1a–1h, Taiwan, Japan, Paris. */
export async function seedExistingUser(stack: Stack, admin: SupabaseClient): Promise<SeededUser> {
  const u = await seedSignedInUser(stack, admin);
  try {
    await fillExistingUser(stack, admin, u);
  } catch (e) {
    await admin.auth.admin.deleteUser(u.id); // never leave a half-seeded user behind
    throw e;
  }
  return u;
}

async function fillExistingUser(stack: Stack, admin: SupabaseClient, u: SeededUser): Promise<void> {
  const db = await clientFor(stack, u);
  // The seven categories from setup (R15) plus Debts; allocations leave the budget the boards' £3,886.23.
  const categories: [string, "need" | "want", number][] = [
    ["Housing", "need", 95000],
    ["Grocery", "need", 40000],
    ["Transport", "need", 12000],
    ["Subscription", "need", 7096],
    ["Eating out & Socialising", "want", 16000],
    ["Shopping", "want", 12000],
    ["Health and fitness", "want", 4000],
    ["Debts", "need", 22000],
  ];
  // The budget runs from the start day 19 days ago to the day before it next month (24 Nov – 23 Dec on the boards).
  const start = new Date(iso(boardDays.budgetStart) + "T00:00:00Z");
  const startDay = Math.min(start.getUTCDate(), 28);
  start.setUTCDate(startDay);
  const end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, startDay - 1));
  must(
    await db.rpc("complete_onboarding", {
      p_start_day: startDay,
      p_start: start.toISOString().slice(0, 10),
      p_end: end.toISOString().slice(0, 10),
      p_income_pence: 418623, // £4,186.23 less £300 savings = the boards' £3,886.23 budget
      p_savings_pence: 30000,
      p_categories: categories.map(([name, kind, amount_pence]) => ({ name, kind, amount_pence })),
      p_funds: [
        { name: "Emergency savings", amount_pence: 20000, already_saved_pence: 190000 },
        { name: "Japan", amount_pence: 10000, already_saved_pence: 80000 },
        { name: "Taiwan", amount_pence: 0, already_saved_pence: 160000 },
      ],
    }),
  );
  await admin.from("profiles").update({ timezone_detected: true }).eq("user_id", u.id);
  const cats = must(await db.from("categories").select("id,name")) as { id: string; name: string }[];
  const cat = (name: string) => cats.find((c) => c.name === name)!.id;
  const funds = must(await db.from("funds").select("id,name")) as { id: string; name: string }[];
  const fund = (name: string) => funds.find((f) => f.name === name)!.id;
  must(await db.from("funds").update({ target_pence: 300000 }).eq("id", fund("Emergency savings")));
  must(await db.from("funds").update({ target_pence: 200000, target_date: iso(boardDays.japanStart), kind: "trip" }).eq("id", fund("Japan")));
  must(await db.from("funds").update({ target_pence: 160000, kind: "trip" }).eq("id", fund("Taiwan")));

  // Trips: Taiwan now (day 10 of 43), Japan coming up (£2,000, £800 saved), Paris finished (£92 a day).
  const trips = must(
    await db
      .from("trips")
      .insert([
        { name: "Taiwan", flag: "🇹🇼", start_date: iso(boardDays.taiwanStart), end_date: iso(boardDays.taiwanEnd), budget_pence: 323000, fund_id: fund("Taiwan") },
        { name: "Japan", flag: "🇯🇵", start_date: iso(boardDays.japanStart), end_date: iso(boardDays.japanEnd), budget_pence: 200000, fund_id: fund("Japan") },
        { name: "Paris", flag: "🇫🇷", start_date: iso(-60), end_date: iso(-56) },
      ])
      .select("id,name"),
  ) as { id: string; name: string }[];
  const japan = trips.find((t) => t.name === "Japan")!.id;
  must(await db.from("trip_costs").insert({ trip_id: japan, name: "Flights", planned_pence: 60000, paid_pence: null, booked: false }));
  // Taiwan's plan on the boards: £3,230 = flights £700 + stay £600 + spending money £1,930.
  const taiwan = trips.find((t) => t.name === "Taiwan")!.id;
  must(
    await db.from("trip_costs").insert([
      { trip_id: taiwan, name: "Flights", planned_pence: 70000, paid_pence: 70000, booked: true },
      { trip_id: taiwan, name: "Stay", planned_pence: 60000, paid_pence: 60000, booked: true },
    ]),
  );

  // Paris: 5 days at £92 a day.
  for (let d = 0; d < 5; d++) {
    must(await db.from("transactions").insert({ name: "Paris day " + (d + 1), category_id: cat("Eating out & Socialising"), amount_pence: 9200, date: iso(-60 + d) }));
  }

  // Taiwan: £312.40 over 10 days, card £200.16 and cash £112.24 (NT$4,585 of NT$5,000; NT$415 left), today £23.17.
  const withdrawal = must(await db.rpc("save_cash_withdrawal", { p_id: null, p_date: iso(boardDays.taiwanStart), p_currency: "TWD", p_local: 500000, p_home: 12240, p_note: "Airport ATM" })) as string;
  must(await db.from("cash_withdrawals").update({ fund_id: fund("Taiwan") }).eq("id", withdrawal));
  const card: [string, string, number, number][] = [
    ["7-Eleven", "Grocery", 1840, -9],
    ["Taipei 101", "Eating out & Socialising", 2950, -8],
    ["MRT card top-up", "Transport", 1200, -8],
    ["Din Tai Fung", "Eating out & Socialising", 3460, -7],
    ["Eslite bookshop", "Shopping", 2780, -6],
    ["HSR to Tainan", "Transport", 3170, -4],
    ["Hotel snacks", "Grocery", 2299, -2],
    ["Bubble tea", "Eating out & Socialising", 1179, 0],
    ["Night market", "Eating out & Socialising", 1138, 0],
  ];
  for (const [name, c, amount_pence, day] of card) {
    must(await db.rpc("save_expense", { p_name: name, p_amount_pence: amount_pence, p_category_id: cat(c), p_date: iso(day) }));
  }
  const cashSpends: [string, string, number, number][] = [
    ["Sweet potato", "Eating out & Socialising", 35, -9],
    ["Hammer game", "Eating out & Socialising", 200, -8],
    ["Taxi", "Transport", 1150, -7],
    ["Temple donation", "Shopping", 1000, -5],
    ["Night market dinner", "Eating out & Socialising", 1090, -3],
    ["Guava drink", "Eating out & Socialising", 60, -1],
    ["Lottery", "Eating out & Socialising", 1050, -1],
  ];
  // Cash amounts are in minor units (NT$1 = 100).
  for (const [name, c, local, day] of cashSpends) {
    must(await db.rpc("save_expense", { p_name: name, p_amount_pence: 1, p_category_id: cat(c), p_date: iso(day), p_paid_with: "cash", p_cash_currency: "TWD", p_cash_amount: local * 100 }));
  }

  // Everyday spending in the budget before the trip, so the calendar is full.
  const home: [string, string, number, number][] = [
    ["Waitrose", "Grocery", 3650, -18],
    ["Sainsbury's", "Grocery", 14210, -16],
    ["Costa Coffee", "Eating out & Socialising", 4800, -12],
    ["Boots", "Health and fitness", 6200, -11],
    ["TfL", "Transport", 850, -17],
    ["Dishoom", "Eating out & Socialising", 4200, -15],
    ["Uniqlo", "Shopping", 3999, -14],
  ];
  for (const [name, c, amount_pence, day] of home) {
    must(await db.rpc("save_expense", { p_name: name, p_amount_pence: amount_pence, p_category_id: cat(c), p_date: iso(day) }));
  }

  // Recurring payments (1a–1h): Rent paid on the 1st; £122.98 left to pay by 23 Dec.
  const recurring: [string, string, number, number, "monthly"][] = [
    ["Rent", "Housing", 95000, -12, "monthly"],
    ["Spotify", "Subscription", 1199, 2, "monthly"],
    ["Gym", "Health and fitness", 3500, 5, "monthly"],
    ["Netflix", "Subscription", 1099, 7, "monthly"],
    ["Phone", "Subscription", 2500, 9, "monthly"],
    ["Clearpay · Zara", "Debts", 4000, 10, "monthly"],
  ];
  for (const [name, c, amount_pence, day, frequency] of recurring) {
    const rule = must(await db.from("recurring_rules").insert({ name, category_id: cat(c), frequency, anchor_date: iso(day) }).select("id").single()) as { id: string };
    must(await db.from("recurring_prices").insert({ rule_id: rule.id, effective_from: iso(day), amount_pence }));
    if (day < 0) {
      // Already paid: the payment is written now (the app would add it on the first visit), so the figures read back at once.
      must(await db.from("transactions").insert({ name, category_id: cat(c), amount_pence, date: iso(day), recurring_rule_id: rule.id }));
      must(await db.from("recurring_rules").update({ generated_through: iso(day) }).eq("id", rule.id));
    }
  }

  // Debts (14–14f): £1,400 left, £540 paid off, 3 debts.
  const debts = must(
    await db
      .from("debts")
      .insert([
        { name: "Clearpay · Zara", owed_pence: 16000, pay_by: iso(boardDays.budgetEnd) },
        { name: "Credit card", owed_pence: 132000, monthly_pence: 10000 },
        { name: "Owe Mum", owed_pence: 46000 },
      ])
      .select("id,name"),
  ) as { id: string; name: string }[];
  const paid: [string, number, number][] = [
    // Paid before this budget began, so they stay out of its £1,529.25 spent.
    ["Clearpay · Zara", 8000, -30],
    ["Credit card", 40000, -26],
    ["Owe Mum", 6000, -25],
  ];
  for (const [name, amount_pence, day] of paid) {
    const debt = debts.find((d) => d.name === name)!.id;
    must(await db.from("transactions").insert({ name: `${name} payment`, category_id: cat("Debts"), amount_pence, date: iso(day), debt_id: debt }));
  }
}
