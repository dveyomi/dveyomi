import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { addDays, type IsoDate } from "../../src/lib/calc/dates";
import { monthlyOn } from "../../src/lib/calc/payday";
import { periodContaining, previousPeriod } from "../../src/lib/calc/periods";
import { seedSignedInUser, type SeededUser, type Stack } from "../session";

// Look-alike data for the design audit: the boards' own sample numbers, placed around today so every
// screen can be compared with its board like for like. One named account per state the boards need
// (e2e/audit/scenarios.ts says which board uses which). The boards are drawn on 13 Dec, inside the
// budget 24 Nov – 23 Dec, on day 10 of the Taiwan trip 4 Dec – 15 Jan.
//
// Every date is an offset from the `today` a seed is given: the real today (the database's), so the
// database functions that refuse a today more than a day away (record_leftover, cover_overspend…) accept
// the seed's writes and the board's own steps. A board that needs another day moves the data, not the
// clock (decisions-for-david.md, Task 8b); the app's test clock (src/lib/clock.ts) only moves what the
// app reads as today, for a scenario that writes nothing through those functions.

/** Today as the local database sees it (UTC), which the seeds' dates are offsets from by default. */
export const realToday = (): IsoDate => new Date().toISOString().slice(0, 10);

/** The date `daysFromToday` days from `today` (the real today unless given). */
export const iso = (daysFromToday: number, today: IsoDate = realToday()): IsoDate => addDays(today, daysFromToday);

/** The board's dates as offsets from today (13 Dec on the boards). */
export const boardDays = {
  budgetStart: -19, // 24 Nov
  budgetEnd: 10, // 23 Dec
  taiwanStart: -9, // 4 Dec
  taiwanEnd: 33, // 15 Jan
  japanStart: 112, // 4 Apr
  japanEnd: 126, // 18 Apr
} as const;

/** A seeded account: its user (null for signed-out) and the ids a board's path can use. */
export type Seeded = { user: SeededUser | null; ids: Record<string, string> };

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

/** Seeds a user with `fill`, deleting it again if filling fails (never a half-seeded user left behind). */
async function seeded(stack: Stack, admin: SupabaseClient, fill: (u: SeededUser) => Promise<void>): Promise<SeededUser> {
  const u = await seedSignedInUser(stack, admin);
  try {
    await fill(u);
  } catch (e) {
    await admin.auth.admin.deleteUser(u.id);
    throw e;
  }
  return u;
}

/** The ids the boards' paths use, for whichever of these the account has. */
export async function idsOf(admin: SupabaseClient, userId: string): Promise<Record<string, string>> {
  const named: [string, string, string][] = [
    ["fundEmergency", "funds", "Emergency savings"],
    ["debtCard", "debts", "Credit card"],
    ["categoryDebts", "categories", "Debts"],
    ["tripTaiwan", "trips", "Taiwan"],
    ["tripJapan", "trips", "Japan"],
    ["tripParis", "trips", "Paris"],
    ["tripLisbon", "trips", "Lisbon"],
    ["tripThailand", "trips", "Thailand"],
    ["tripSEA", "trips", "Southeast Asia"],
    ["tripGap", "trips", "Gap year"],
    ["tripBali", "trips", "Bali"],
    ["tripAmsterdam", "trips", "Amsterdam"],
    ["stopChiangMai", "trip_stops", "Chiang Mai"],
    ["txnTrip", "transactions", "7-Eleven"],
    ["txnHome", "transactions", "Waitrose"],
    ["txnAuto", "transactions", "Spotify"],
    ["catGrocery", "categories", "Grocery"],
    ["catEating", "categories", "Eating out & Socialising"],
    ["ruleNetflix", "recurring_rules", "Netflix"],
  ];
  const ids: Record<string, string> = {};
  for (const [key, table, name] of named) {
    const column = table === "trip_stops" ? "place" : "name";
    const row = must(await admin.from(table).select("id").eq("user_id", userId).eq(column, name).limit(1).maybeSingle()) as { id: string } | null;
    if (row) ids[key] = row.id;
  }
  return ids;
}

/** The seven categories from setup (R15), with the boards' budgets. */
const R15: [string, "need" | "want", number][] = [
  ["Housing", "need", 95000],
  ["Grocery", "need", 40000],
  ["Transport", "need", 12000],
  ["Subscription", "need", 6000],
  ["Eating out & Socialising", "want", 16000],
  ["Shopping", "want", 12000],
  ["Health and fitness", "want", 4000],
];

/** Onboards `u` with a budget starting today (start day = today's day), as setup would. */
async function onboardToday(db: SupabaseClient, today: IsoDate, o: { incomePence: number; savingsPence: number; categories: [string, "need" | "want", number][]; funds: { name: string; amount_pence: number; already_saved_pence: number }[] }) {
  const startDay = Number(today.slice(8, 10));
  const p = periodContaining(today, monthlyOn(startDay), []);
  must(
    await db.rpc("complete_onboarding", {
      p_start_day: startDay,
      p_start: p.start,
      p_end: p.end,
      p_income_pence: o.incomePence,
      p_savings_pence: o.savingsPence,
      p_categories: o.categories.map(([name, kind, amount_pence]) => ({ name, kind, amount_pence })),
      p_funds: o.funds,
    }),
  );
}

// ── The accounts ─────────────────────────────────────────────────────────────────────────────────

/**
 * new-user: signed up, setup not started (A1b–A3b, A7, and A5 and A6 after "Set up later"). Paid on the
 * 24th, the boards' payday, with setup's own rule for a payday on a weekend (the day before).
 */
export async function seedNewUser(stack: Stack, admin: SupabaseClient): Promise<SeededUser> {
  const u = await seedSignedInUser(stack, admin);
  must(await admin.from("profiles").update({ budget_start_day: 24, nonworking_rule: "before" }).eq("user_id", u.id));
  return u;
}

/**
 * skipped-setup: setup finished today taking every default and skipping every optional step: the seven
 * categories, £4,186.23 income, no savings fund, and nothing added since (no bills, debts, trips or spending).
 */
export async function seedSkippedSetup(stack: Stack, admin: SupabaseClient, today: IsoDate = realToday()): Promise<SeededUser> {
  return seeded(stack, admin, (u) => fillSkippedSetup(stack, admin, u, today));
}

async function fillSkippedSetup(stack: Stack, admin: SupabaseClient, u: SeededUser, today: IsoDate): Promise<void> {
  const db = await clientFor(stack, u);
  await onboardToday(db, today, { incomePence: 418623, savingsPence: 0, categories: R15, funds: [] });
  must(await admin.from("profiles").update({ timezone_detected: true }).eq("user_id", u.id));
}

/**
 * repeat-payer: skipped-setup, plus Netflix £10.99 paid by hand on the same day of three months running, the
 * last 26 days ago, and no recurring payment for it: Expenses asks if it is one (E6, E6y, E6n).
 */
export async function seedRepeatPayer(stack: Stack, admin: SupabaseClient, today: IsoDate = realToday()): Promise<SeededUser> {
  return seeded(stack, admin, async (u) => {
    await fillSkippedSetup(stack, admin, u, today);
    const db = await clientFor(stack, u);
    const sub = must(await db.from("categories").select("id").eq("name", "Subscription").single()) as { id: string };
    const last = addDays(today, -26);
    for (const back of [2, 1, 0]) {
      const d = new Date(`${last}T00:00:00Z`);
      d.setUTCMonth(d.getUTCMonth() - back);
      must(await db.from("transactions").insert({ name: "Netflix", category_id: sub.id, amount_pence: 1099, date: d.toISOString().slice(0, 10) }));
    }
  });
}

/** no-categories: skipped-setup, then every category removed (D11: Spending with no categories, £4,186.23 to spend). */
export async function seedNoCategories(stack: Stack, admin: SupabaseClient, today: IsoDate = realToday()): Promise<SeededUser> {
  return seeded(stack, admin, async (u) => {
    await fillSkippedSetup(stack, admin, u, today);
    must(await admin.from("allocations").delete().eq("user_id", u.id));
    must(await admin.from("categories").delete().eq("user_id", u.id));
  });
}

/** mid-budget: months of data matching the boards: budget, funds, debts 14–14f, recurring 1a–1h, Taiwan, Japan, Paris. */
export async function seedExistingUser(stack: Stack, admin: SupabaseClient, today: IsoDate = realToday()): Promise<SeededUser> {
  return seeded(stack, admin, (u) => fillExistingUser(stack, admin, u, today));
}

/**
 * grid-edges: mid-budget plus B4's edge cases on the grid: a £1.2k day (an IKEA order on rent day) and
 * Gym's payment ten days ago (the day before Taiwan), added by the app and not yet checked. A refund day can't be shown: Pocket
 * records no money in (amounts are at least 1p).
 */
export async function seedGridEdges(stack: Stack, admin: SupabaseClient, today: IsoDate = realToday()): Promise<SeededUser> {
  return seeded(stack, admin, async (u) => {
    await fillExistingUser(stack, admin, u, today);
    const db = await clientFor(stack, u);
    const cats = must(await db.from("categories").select("id,name")) as { id: string; name: string }[];
    const cat = (name: string) => cats.find((c) => c.name === name)!.id;
    must(await db.rpc("save_expense", { p_name: "IKEA", p_amount_pence: 25000, p_category_id: cat("Shopping"), p_date: iso(-12, today) }));
    must(await db.from("transactions").insert({ name: "Gym", category_id: cat("Health and fitness"), amount_pence: 3500, date: iso(-10, today), unchecked: true }));
  });
}

/**
 * auto-added: mid-budget plus Spotify £11.99 added by the app on its due day, today (B1q, B10q, R38a): the
 * job's row (source "recurring", linked to the rule), and the rule marked done through this month's due day,
 * so it leaves Coming up.
 */
export async function seedAutoAdded(stack: Stack, admin: SupabaseClient, today: IsoDate = realToday()): Promise<SeededUser> {
  return seeded(stack, admin, async (u) => {
    await fillExistingUser(stack, admin, u, today);
    const db = await clientFor(stack, u);
    const cats = must(await db.from("categories").select("id,name")) as { id: string; name: string }[];
    const rule = must(await db.from("recurring_rules").select("id").eq("name", "Spotify").single()) as { id: string };
    const subscription = cats.find((c) => c.name === "Subscription")!.id;
    must(await db.from("transactions").insert({ name: "Spotify", category_id: subscription, amount_pence: 1199, date: today, recurring_rule_id: rule.id, source: "recurring" }));
    // Due in two days on the sample data; the app's row stands for this month's payment, so it's done through then.
    must(await db.from("recurring_rules").update({ generated_through: iso(2, today) }).eq("id", rule.id));
  });
}

/** trip-ended: mid-budget, but Taiwan ended yesterday with trip money and NT$415 cash left (the H4 boards). */
export async function seedTripEnded(stack: Stack, admin: SupabaseClient, today: IsoDate = realToday()): Promise<SeededUser> {
  // Taiwan runs 43 days to boardDays.taiwanEnd (33): moved 34 days back, its last day was yesterday.
  return seeded(stack, admin, (u) => fillExistingUser(stack, admin, u, today, -(boardDays.taiwanEnd + 1)));
}

/**
 * ended-budget: payday. The last budget ended yesterday with £373.83 left over and isn't reviewed (D1b, D9…);
 * the new one starts today. `reviewed`: its leftover was carried into the new budget (D9c, D9r, D8, D1c).
 *
 * Three budgets, all with the same start day (today's): an earlier one, reviewed, where Eating out went over
 * (£178 of £160), so with the last one's £182 the review suggests their average, £180 (D9's tip); the last one, whose
 * categories are D9's (Grocery £360, Eating out £182, Transport £96.40, Shopping £112 of their budgets) and
 * bills; and the new one: £4,286.23 income, £400 savings, six monthly payments (£1,072.98) all still to come.
 */
/**
 * ended-budget and reviewed-budget, and Task 8c's variants of them: `overspent`, the last budget went
 * £84.20 over and it was taken from this one (starts-short, ST1c–ST1e); `savedPence`, that much went to
 * Emergency savings from the last budget's spending money (saved-last-budget, D8s).
 */
export async function seedEndedBudget(
  stack: Stack,
  admin: SupabaseClient,
  o: { reviewed: boolean; overspent?: boolean; savedPence?: number },
  today: IsoDate = realToday(),
): Promise<SeededUser> {
  return seeded(stack, admin, async (u) => {
    const db = await clientFor(stack, u);
    const startDay = Number(today.slice(8, 10));
    const current = periodContaining(today, monthlyOn(startDay), []);
    const last = previousPeriod(current, monthlyOn(startDay), []);
    const earlier = previousPeriod(last, monthlyOn(startDay), []);
    // The last budget: £2,497.21 income less £300 savings = £2,197.21 to spend, £1,823.38 spent, £373.83 left.
    must(
      await db.rpc("complete_onboarding", {
        p_start_day: startDay,
        p_start: earlier.start,
        p_end: earlier.end,
        p_income_pence: 249721,
        p_savings_pence: 30000,
        p_categories: [...R15, ["Debts", "need", 22000] as const].map(([name, kind, amount_pence]) => ({ name, kind, amount_pence })),
        p_funds: [
          { name: "Emergency savings", amount_pence: 30000, already_saved_pence: 190000 },
          { name: "Investment", amount_pence: 0, already_saved_pence: 50000 },
          { name: "Japan", amount_pence: 0, already_saved_pence: 80000 },
        ],
      }),
    );
    must(await admin.from("profiles").update({ timezone_detected: true }).eq("user_id", u.id));
    // D9d's funds: Emergency savings and Investment, then the Japan trip's pot.
    const japanFund = (must(await db.from("funds").select("id").eq("name", "Japan").single()) as { id: string }).id;
    must(await db.from("funds").update({ target_pence: 200000, target_date: iso(boardDays.japanStart, today), kind: "trip" }).eq("id", japanFund));
    must(await db.from("trips").insert({ name: "Japan", flag: "🇯🇵", start_date: iso(boardDays.japanStart, today), end_date: iso(boardDays.japanEnd, today), budget_pence: 200000, fund_id: japanFund }));
    const cats = must(await db.from("categories").select("id,name")) as { id: string; name: string }[];
    const cat = (name: string) => cats.find((c) => c.name === name)!.id;
    const spend = async (rows: [string, string, number][], from: IsoDate) => {
      for (const [name, c, amount_pence] of rows) must(await db.from("transactions").insert({ name, category_id: cat(c), amount_pence, date: addDays(from, 2) }));
    };

    // The earlier budget: Eating out £178 of £160. Its spending goes in before it is marked reviewed: spending
    // added to a reviewed budget is carried on as a late change, and record_leftover would then refuse £373.83.
    const earlierId = (must(await db.from("budget_periods").select("id").eq("start_date", earlier.start).single()) as { id: string }).id;
    await spend([["Dishoom", "Eating out & Socialising", 17800], ["Sainsbury's", "Grocery", 30000]], earlier.start);
    must(await admin.from("budget_periods").update({ reviewed_at: new Date().toISOString() }).eq("id", earlierId));

    must(await db.rpc("renew_period", { p_start: last.start, p_end: last.end }));
    await spend(
      [
        ["Rent", "Housing", 95000],
        ["Sainsbury's", "Grocery", 36000],
        ["TfL", "Transport", 9640],
        ["Spotify, Netflix and phone", "Subscription", 4798],
        ["Dishoom", "Eating out & Socialising", 18200],
        ["Uniqlo", "Shopping", 11200],
        ["Gym", "Health and fitness", 3500],
        ["Clearpay · Zara", "Debts", 4000],
        // starts-short: £458.03 more, so the last budget went £84.20 over instead of leaving £373.83.
        ...(o.overspent ? ([["Weekend away", "Eating out & Socialising", 45803]] as [string, string, number][]) : []),
      ],
      last.start,
    );
    const lastId = (must(await db.from("budget_periods").select("id").eq("start_date", last.start).single()) as { id: string }).id;
    if (o.savedPence) {
      // saved-last-budget: Add money to Emergency savings "From this month's spending money" in the last
      // budget, as add_to_fund does then: its carry goes down, with a to_fund adjustment and the contribution.
      const emergency = (must(await db.from("funds").select("id").eq("name", "Emergency savings").single()) as { id: string }).id;
      const row = must(await admin.from("budget_periods").select("unassigned_carry_pence").eq("id", lastId).single()) as { unassigned_carry_pence: number };
      must(await admin.from("budget_periods").update({ unassigned_carry_pence: row.unassigned_carry_pence - o.savedPence }).eq("id", lastId));
      must(await admin.from("carry_adjustments").insert({ user_id: u.id, period_id: lastId, fund_id: emergency, amount_pence: -o.savedPence, reason: "to_fund" }));
      must(await admin.from("fund_movements").insert({ user_id: u.id, fund_id: emergency, date: addDays(last.start, 5), kind: "contribution", amount_pence: o.savedPence }));
    }

    const next = must(await db.rpc("renew_period", { p_start: current.start, p_end: current.end })) as { id: string };
    must(await admin.from("budget_periods").update({ income_pence: 428623, savings_pence: 40000 }).eq("id", next.id));
    // The bills: every one still to come in the new budget, rent on its 9th day (D1b's "rent due 1 Jan").
    const bills: [string, string, number, number][] = [
      ["Rent", "Housing", 95000, 8],
      ["Spotify", "Subscription", 1199, 10],
      ["Gym", "Health and fitness", 3500, 13],
      ["Netflix", "Subscription", 1099, 15],
      ["Phone", "Subscription", 2500, 17],
      ["Clearpay · Zara", "Debts", 4000, 18],
    ];
    for (const [name, c, amount_pence, day] of bills) {
      const rule = must(await db.from("recurring_rules").insert({ name, category_id: cat(c), frequency: "monthly", anchor_date: addDays(today, day) }).select("id").single()) as { id: string };
      must(await db.from("recurring_prices").insert({ rule_id: rule.id, effective_from: addDays(today, day), amount_pence }));
    }

    if (o.reviewed) {
      // Carry over (or, over budget, take it from this one), as D9's button does: record_leftover checks the
      // amount against its own figures.
      const result = o.overspent ? -8420 : 37383 - (o.savedPence ?? 0);
      must(await db.rpc("record_leftover", { p_period_id: lastId, p_today: today, p_amount_pence: result, p_destination: "next_period" }));
    }
  });
}

/**
 * over-budget: day 20 of the budget (like mid-budget), Eating out & Socialising £84.20 over (£244.20 of £160),
 * Grocery £11.60 left, Transport £2.00 left, Shopping exactly spent, Emergency savings holding £1,900: D10 and
 * D13's "£84.20" with D13's three sources (£11.60 + £2.00 + £70.60). The budget's money is £13.60 short of its
 * categories' budgets, so the whole budget is over by the same £84.20 as the category.
 */
export async function seedOverBudget(
  stack: Stack,
  admin: SupabaseClient,
  today: IsoDate = realToday(),
  /**
   * Task 8c's variants: "part", no savings, so only Grocery's £11.60 and Transport's £2.00 can cover it
   * (part-cover, D13p); "none", every category spent to its limit or past it and no savings
   * (nothing-to-cover, D10n: Eating out £220 of £160, Shopping £152 of £120, still £84.20 over).
   */
  cover: "all" | "part" | "none" = "all",
): Promise<SeededUser> {
  return seeded(stack, admin, async (u) => {
    const db = await clientFor(stack, u);
    const start = iso(boardDays.budgetStart, today);
    const startDay = Math.min(Number(start.slice(8, 10)), 28);
    const p = periodContaining(today, monthlyOn(startDay), []);
    must(
      await db.rpc("complete_onboarding", {
        p_start_day: startDay,
        p_start: p.start,
        p_end: p.end,
        p_income_pence: cover === "none" ? 80780 : 78640, // £786.40 to spend, £800 budgeted (nothing-to-cover: £807.80)
        p_savings_pence: 0,
        p_categories: [
          ["Grocery", "need", 40000],
          ["Transport", "need", 12000],
          ["Eating out & Socialising", "want", 16000],
          ["Shopping", "want", 12000],
        ].map(([name, kind, amount_pence]) => ({ name, kind, amount_pence })),
        p_funds: cover === "all" ? [{ name: "Emergency savings", amount_pence: 0, already_saved_pence: 190000 }] : [],
      }),
    );
    must(await admin.from("profiles").update({ timezone_detected: true }).eq("user_id", u.id));
    const cats = must(await db.from("categories").select("id,name")) as { id: string; name: string }[];
    const cat = (name: string) => cats.find((c) => c.name === name)!.id;
    const rows: [string, string, number, number][] =
      cover === "none"
        ? [
            ["Dishoom", "Eating out & Socialising", 12000, -12],
            ["Birthday drinks", "Eating out & Socialising", 10000, -3],
            ["Sainsbury's", "Grocery", 40000, -10],
            ["TfL", "Transport", 12000, -8],
            ["Uniqlo", "Shopping", 15200, -5],
          ]
        : [
            ["Dishoom", "Eating out & Socialising", 14420, -12],
            ["Birthday drinks", "Eating out & Socialising", 10000, -3],
            ["Sainsbury's", "Grocery", 38840, -10],
            ["TfL", "Transport", 11800, -8],
            ["Uniqlo", "Shopping", 12000, -5],
          ];
    for (const [name, c, amount_pence, day] of rows) {
      must(await db.rpc("save_expense", { p_name: name, p_amount_pence: amount_pence, p_category_id: cat(c), p_date: iso(day, today) }));
    }
  });
}

/**
 * category-over: day 20 of the budget, Eating out & Socialising £12.40 over (£172.40 of £160) while the budget
 * has plenty left (D1o): Shopping £65.70 left and Health and fitness £40.00 untouched (D13o's sources),
 * Grocery £87.57 left, Emergency savings holding £1,900.
 */
export async function seedCategoryOver(stack: Stack, admin: SupabaseClient, today: IsoDate = realToday()): Promise<SeededUser> {
  return seeded(stack, admin, async (u) => {
    const db = await clientFor(stack, u);
    const start = iso(boardDays.budgetStart, today);
    const startDay = Math.min(Number(start.slice(8, 10)), 28);
    const p = periodContaining(today, monthlyOn(startDay), []);
    must(
      await db.rpc("complete_onboarding", {
        p_start_day: startDay,
        p_start: p.start,
        p_end: p.end,
        p_income_pence: 418623,
        p_savings_pence: 30000,
        p_categories: R15.map(([name, kind, amount_pence]) => ({ name, kind, amount_pence })),
        p_funds: [{ name: "Emergency savings", amount_pence: 30000, already_saved_pence: 190000 }],
      }),
    );
    must(await admin.from("profiles").update({ timezone_detected: true }).eq("user_id", u.id));
    const cats = must(await db.from("categories").select("id,name")) as { id: string; name: string }[];
    const cat = (name: string) => cats.find((c) => c.name === name)!.id;
    const rows: [string, string, number, number][] = [
      ["Rent", "Housing", 95000, -19],
      ["Dishoom", "Eating out & Socialising", 13850, -6],
      ["Pret", "Eating out & Socialising", 3390, 0],
      ["Sainsbury's", "Grocery", 31243, -4],
      ["TfL", "Transport", 6200, -8],
      ["Uniqlo", "Shopping", 5430, -5],
      ["Spotify and Netflix", "Subscription", 1200, -9],
    ];
    for (const [name, c, amount_pence, day] of rows) {
      must(await db.rpc("save_expense", { p_name: name, p_amount_pence: amount_pence, p_category_id: cat(c), p_date: iso(day, today) }));
    }
  });
}

/** nothing-entered: a budget starting today with no income, savings or categories (D8z). */
export async function seedNothingEntered(stack: Stack, admin: SupabaseClient, today: IsoDate = realToday()): Promise<SeededUser> {
  return seeded(stack, admin, async (u) => {
    await fillSkippedSetup(stack, admin, u, today);
    must(await admin.from("allocations").delete().eq("user_id", u.id));
    must(await admin.from("categories").delete().eq("user_id", u.id));
    must(await admin.from("budget_periods").update({ income_pence: 0, savings_pence: 0 }).eq("user_id", u.id));
  });
}

/** The Friday on or before `today` (0 = Sunday … 5 = Friday): D8m's start, a Sunday payday moved back. */
export function lastFriday(today: IsoDate = realToday()): IsoDate {
  const day = new Date(`${today}T00:00:00Z`).getUTCDay();
  return addDays(today, -((day + 2) % 7));
}

/**
 * moved-payday: paid on the day of the month that is the Sunday after lastFriday(), moved to the working day
 * before, so the budget starts on that Friday (D8m: "your December pay day, the 20th, is a Sunday"). Weekends
 * only (no bank holiday region). Shown with the test clock on that Friday, its first day.
 */
export async function seedMovedPayday(stack: Stack, admin: SupabaseClient, today: IsoDate = realToday()): Promise<SeededUser> {
  return seeded(stack, admin, async (u) => {
    const db = await clientFor(stack, u);
    const friday = lastFriday(today);
    const startDay = Number(addDays(friday, 2).slice(8, 10));
    must(await admin.from("profiles").update({ nonworking_rule: "before", holiday_region: null, timezone_detected: true }).eq("user_id", u.id));
    const settings = { ...monthlyOn(startDay), nonworking: "before" as const };
    const p = periodContaining(friday, settings, []);
    must(
      await db.rpc("complete_onboarding", {
        p_start_day: startDay,
        p_start: p.start,
        p_end: p.end,
        p_income_pence: 428623,
        p_savings_pence: 40000,
        p_categories: R15.map(([name, kind, amount_pence]) => ({ name, kind, amount_pence })),
        p_funds: [{ name: "Emergency savings", amount_pence: 40000, already_saved_pence: 190000 }],
      }),
    );
  });
}

/** Taiwan's card spending on the boards (day offsets from today, 13 Dec): £200.16. */
const TAIWAN_CARD: [string, string, number, number][] = [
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
/** Taiwan's cash spending, in NT$ (minor units ×100 when saved): £112.24 of NT$5,000 (NT$415 left). */
const TAIWAN_CASH: [string, string, number, number][] = [
  ["Sweet potato", "Eating out & Socialising", 35, -9],
  ["Hammer game", "Eating out & Socialising", 200, -8],
  ["Taxi", "Transport", 1150, -7],
  ["Temple donation", "Shopping", 1000, -5],
  ["Night market dinner", "Eating out & Socialising", 1090, -3],
  ["Guava drink", "Eating out & Socialising", 60, -1],
  ["Lottery", "Eating out & Socialising", 1050, -1],
];

async function fillExistingUser(stack: Stack, admin: SupabaseClient, u: SeededUser, today: IsoDate, tw = 0): Promise<void> {
  const db = await clientFor(stack, u);
  const at = (days: number) => iso(days, today);
  // Taiwan's dates (the trip, its cash and its spending), moved by `tw` days for the trip-ended account.
  const atTw = (days: number) => iso(days + tw, today);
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
  const start = new Date(at(boardDays.budgetStart) + "T00:00:00Z");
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
        // F1–F6 and the C boards: Investment £100, no target.
        { name: "Investment", amount_pence: 0, already_saved_pence: 10000 },
        { name: "Japan", amount_pence: 10000, already_saved_pence: 80000 },
        { name: "Taiwan", amount_pence: 0, already_saved_pence: 160000 },
      ],
    }),
  );
  must(await admin.from("profiles").update({ timezone_detected: true }).eq("user_id", u.id));
  const cats = must(await db.from("categories").select("id,name")) as { id: string; name: string }[];
  const cat = (name: string) => cats.find((c) => c.name === name)!.id;
  const funds = must(await db.from("funds").select("id,name")) as { id: string; name: string }[];
  const fund = (name: string) => funds.find((f) => f.name === name)!.id;
  // F1–F3, FA1, FA2: Emergency savings in teal, 38% of £5,000; Investment in violet.
  must(await db.from("funds").update({ target_pence: 500000, colour: "3" }).eq("id", fund("Emergency savings")));
  must(await db.from("funds").update({ colour: "2" }).eq("id", fund("Investment")));
  must(await db.from("funds").update({ target_pence: 200000, target_date: at(boardDays.japanStart), kind: "trip" }).eq("id", fund("Japan")));
  must(await db.from("funds").update({ target_pence: 160000, kind: "trip" }).eq("id", fund("Taiwan")));

  // Trips: Taiwan now (day 10 of 43), Japan coming up (£2,000, £800 saved), Paris finished (£92 a day).
  const trips = must(
    await db
      .from("trips")
      .insert([
        { name: "Taiwan", flag: "🇹🇼", start_date: atTw(boardDays.taiwanStart), end_date: atTw(boardDays.taiwanEnd), budget_pence: 323000, fund_id: fund("Taiwan") },
        { name: "Japan", flag: "🇯🇵", start_date: at(boardDays.japanStart), end_date: at(boardDays.japanEnd), budget_pence: 200000, fund_id: fund("Japan") },
        { name: "Paris", flag: "🇫🇷", start_date: at(-60), end_date: at(-56) },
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
    must(await db.from("transactions").insert({ name: "Paris day " + (d + 1), category_id: cat("Eating out & Socialising"), amount_pence: 9200, date: at(-60 + d) }));
  }

  // Taiwan: £312.40 over 10 days, card £200.16 and cash £112.24 (NT$4,585 of NT$5,000; NT$415 left), today £23.17.
  const withdrawal = must(await db.rpc("save_cash_withdrawal", { p_id: null, p_date: atTw(boardDays.taiwanStart), p_currency: "TWD", p_local: 500000, p_home: 12240, p_note: "Airport ATM" })) as string;
  must(await db.from("cash_withdrawals").update({ fund_id: fund("Taiwan") }).eq("id", withdrawal));
  const card = TAIWAN_CARD;
  for (const [name, c, amount_pence, day] of card) {
    must(await db.rpc("save_expense", { p_name: name, p_amount_pence: amount_pence, p_category_id: cat(c), p_date: atTw(day) }));
  }
  const cashSpends = TAIWAN_CASH;
  // Cash amounts are in minor units (NT$1 = 100).
  for (const [name, c, local, day] of cashSpends) {
    must(await db.rpc("save_expense", { p_name: name, p_amount_pence: 1, p_category_id: cat(c), p_date: atTw(day), p_paid_with: "cash", p_cash_currency: "TWD", p_cash_amount: local * 100 }));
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
    must(await db.rpc("save_expense", { p_name: name, p_amount_pence: amount_pence, p_category_id: cat(c), p_date: at(day) }));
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
    const rule = must(await db.from("recurring_rules").insert({ name, category_id: cat(c), frequency, anchor_date: at(day) }).select("id").single()) as { id: string };
    must(await db.from("recurring_prices").insert({ rule_id: rule.id, effective_from: at(day), amount_pence }));
    if (day < 0) {
      // Already paid: the payment is written now (the app would add it on the first visit), so the figures read back at once.
      must(await db.from("transactions").insert({ name, category_id: cat(c), amount_pence, date: at(day), recurring_rule_id: rule.id }));
      must(await db.from("recurring_rules").update({ generated_through: at(day) }).eq("id", rule.id));
    }
  }

  // Debts (G1–G3): £1,360 left, £500 paid off, 3 debts, and Phone paid off.
  const debts = must(
    await db
      .from("debts")
      .insert([
        // G1's colours: Clearpay rose, the card violet, Mum teal.
        { name: "Clearpay · Zara", owed_pence: 16000, pay_by: at(boardDays.budgetEnd), colour: "4" },
        { name: "Credit card", owed_pence: 120000, monthly_pence: 10000, colour: "2" },
        { name: "Owe Mum", owed_pence: 50000, colour: "3" },
        { name: "Phone", owed_pence: 30000 },
      ])
      .select("id,name"),
  ) as { id: string; name: string }[];
  const paid: [string, number, number][] = [
    // Paid before this budget began, so they stay out of its £1,529.25 spent.
    ["Clearpay · Zara", 8000, -30],
    ["Credit card", 10000, -30],
    ["Credit card", 10000, -60],
    ["Credit card", 2000, -71],
    ["Owe Mum", 20000, -25],
    ["Phone", 30000, -90],
  ];
  for (const [name, amount_pence, day] of paid) {
    const debt = debts.find((d) => d.name === name)!.id;
    must(await db.from("transactions").insert({ name: `${name} payment`, category_id: cat("Debts"), amount_pence, date: at(day), debt_id: debt }));
  }

  if (tw !== 0) {
    // trip-ended: the rest of the trip, to the boards' £1,781.80 spending (H4-2), the biggest day its 28th
    // (Thu 31 Dec, £194.95); flights came to £690.
    const first = boardDays.taiwanStart;
    for (let day = 11; day <= 43; day++) {
      const pence = day === 28 ? 19495 : day === 11 ? 4003 : 3982;
      must(await db.rpc("save_expense", { p_name: `Taiwan day ${day}`, p_amount_pence: pence, p_category_id: cat(day % 3 === 0 ? "Transport" : "Eating out & Socialising"), p_date: atTw(first + day - 1) }));
    }
    must(await db.from("trip_costs").update({ paid_pence: 69000 }).eq("trip_id", taiwan).eq("name", "Flights"));
    // Moving Taiwan back puts the home spending and the bills on its dates: they stay out of it, as if taken out.
    const ours = new Set([...TAIWAN_CARD, ...TAIWAN_CASH].map((r) => r[0]));
    const onTrip = must(await db.from("transactions").select("id,name").gte("date", atTw(first)).lte("date", atTw(boardDays.taiwanEnd))) as { id: string; name: string }[];
    const home = onTrip.filter((t) => !ours.has(t.name) && !t.name.startsWith("Taiwan day")).map((t) => t.id);
    if (home.length > 0) must(await db.from("transactions").update({ trip_override: true }).in("id", home));
    // The board's pot held the whole plan and paid for everything, so £158.20 is left in it (H4-2). The seed
    // pays only the cash from it (£122.40 of £1,600), so the pot starts £1,329.56 lower to leave the same.
    must(await db.from("funds").update({ opening_pence: 160000 - 132956 }).eq("id", fund("Taiwan")));
  }
}

// ---- Trips (Task 11): the H boards' other trips, each on a skipped-setup budget unless it says otherwise.

type Db = SupabaseClient;
const categoryIds = async (db: Db) => {
  const cats = must(await db.from("categories").select("id,name")) as { id: string; name: string }[];
  return (name: string) => cats.find((c) => c.name === name)!.id;
};
/** Card expenses through save_expense, as the app adds them: [name, category, pence, day from today]. */
async function spend(db: Db, today: IsoDate, rows: [string, string, number, number][]) {
  const cat = await categoryIds(db);
  for (const [name, c, pence, day] of rows) {
    if (pence > 0) must(await db.rpc("save_expense", { p_name: name, p_amount_pence: pence, p_category_id: cat(c), p_date: iso(day, today) }));
  }
}
/** A day's spending for each day of a trip, from `from` days from today, `pence(i)` on its i-th day. */
const daily = (name: string, from: number, days: number, pence: (i: number) => number): [string, string, number, number][] =>
  Array.from({ length: days }, (_, i) => [`${name} day ${i + 1}`, i % 3 === 0 ? "Transport" : "Eating out & Socialising", pence(i), from + i]);
const insertTrip = async (db: Db, row: Record<string, unknown>) => (must(await db.from("trips").insert(row).select("id").single()) as { id: string }).id;

/**
 * trip-shapes: finished trips of each length the chart draws (H5): Gap year (181 days, a bar a month),
 * Southeast Asia (91 days, a bar a week, one big week), Bali (10 days, one huge day and days with nothing)
 * and Amsterdam (2 days). Plus NT$200 cash logged today with no trip on it: Spending abroad? (H3-4).
 */
export async function seedTripShapes(stack: Stack, admin: SupabaseClient, today: IsoDate = realToday()): Promise<SeededUser> {
  return seeded(stack, admin, async (u) => {
    await fillSkippedSetup(stack, admin, u, today);
    const db = await clientFor(stack, u);
    await insertTrip(db, { name: "Gap year", flag: "🎒", start_date: iso(-420, today), end_date: iso(-240, today) });
    await insertTrip(db, { name: "Southeast Asia", flag: "🌏", start_date: iso(-200, today), end_date: iso(-110, today) });
    await insertTrip(db, { name: "Bali", flag: "🇮🇩", start_date: iso(-90, today), end_date: iso(-81, today) });
    await insertTrip(db, { name: "Amsterdam", flag: "🇳🇱", start_date: iso(-60, today), end_date: iso(-59, today) });
    // Gap year: about £62 a day, its fourth month the biggest.
    await spend(db, today, daily("Gap year", -420, 181, (i) => (Math.floor(i / 30) === 3 ? 9000 : 5700)));
    // Southeast Asia: about £63 a day, one week at about £95 a day with a £152.93 day.
    await spend(db, today, daily("Southeast Asia", -200, 91, (i) => (i === 40 ? 15293 : i >= 38 && i <= 44 ? 8000 : 6000)));
    // Bali: a £912 diving day, two days with nothing and a small one.
    const bali = [4000, 3800, 91200, 0, 4100, 0, 1240, 3900, 3500, 4000];
    await spend(db, today, bali.map((p, i) => [i === 2 ? "Diving trip" : `Bali day ${i + 1}`, "Eating out & Socialising", p, -90 + i]));
    await spend(db, today, [
      ["Canal tour", "Eating out & Socialising", 14670, -60],
      ["Rijksmuseum", "Shopping", 9080, -59],
    ]);
    // Cash in another currency with no trip on its day (H3-4).
    const cat = await categoryIds(db);
    must(await db.rpc("save_cash_withdrawal", { p_id: null, p_date: iso(-1, today), p_currency: "TWD", p_local: 500000, p_home: 12240, p_note: null }));
    must(await db.rpc("save_expense", { p_name: "Bubble tea", p_amount_pence: 1, p_category_id: cat("Eating out & Socialising"), p_date: today, p_paid_with: "cash", p_cash_currency: "TWD", p_cash_amount: 20000 }));
  });
}

/**
 * trip-stops: Thailand, day 9 of 28 with a £1,450 budget and £408 spent (H3-16 – H3-18): Bangkok done
 * (£312), Chiang Mai now (£96 over 3 days), Pai still to come. Its only trip, so no past trips (H4-9).
 */
export async function seedTripStops(stack: Stack, admin: SupabaseClient, today: IsoDate = realToday()): Promise<SeededUser> {
  return seeded(stack, admin, async (u) => {
    await fillSkippedSetup(stack, admin, u, today);
    const db = await clientFor(stack, u);
    const id = await insertTrip(db, { name: "Thailand", flag: "🇹🇭", start_date: iso(-8, today), end_date: iso(19, today), budget_pence: 145000 });
    must(
      await db.from("trip_stops").insert([
        { trip_id: id, place: "Bangkok", flag: "🇹🇭", start_date: iso(-8, today), end_date: iso(-3, today) },
        { trip_id: id, place: "Chiang Mai", flag: "🇹🇭", start_date: iso(-2, today), end_date: iso(11, today) },
        { trip_id: id, place: "Pai", flag: "🇹🇭", start_date: iso(12, today), end_date: iso(19, today) },
      ]),
    );
    await spend(db, today, daily("Bangkok", -8, 6, () => 5200));
    await spend(db, today, [
      ["Hostel, 3 nights", "Housing", 3600, -2],
      ["Elephant sanctuary", "Shopping", 3300, -2],
      ["Night bazaar", "Eating out & Socialising", 1400, -1],
      ["Grab rides", "Transport", 900, -1],
      ["Khao soi", "Eating out & Socialising", 400, 0],
    ]);
  });
}

/** trip-long: Southeast Asia, day 56 of 91 with no budget, about £67 a day (H5-3). */
export async function seedTripLong(stack: Stack, admin: SupabaseClient, today: IsoDate = realToday()): Promise<SeededUser> {
  return seeded(stack, admin, async (u) => {
    await fillSkippedSetup(stack, admin, u, today);
    const db = await clientFor(stack, u);
    await insertTrip(db, { name: "Southeast Asia", flag: "🌏", start_date: iso(-55, today), end_date: iso(35, today) });
    await spend(db, today, daily("Southeast Asia", -55, 56, (i) => 6000 + (i % 7) * 200));
  });
}

/** trip-tracking: Taiwan on day 10 of 43 with no budget, the boards' £312.40 spent, card and cash (H3-5n). */
export async function seedTripTracking(stack: Stack, admin: SupabaseClient, today: IsoDate = realToday()): Promise<SeededUser> {
  return seeded(stack, admin, async (u) => {
    await fillSkippedSetup(stack, admin, u, today);
    const db = await clientFor(stack, u);
    await insertTrip(db, { name: "Taiwan", flag: "🇹🇼", start_date: iso(boardDays.taiwanStart, today), end_date: iso(boardDays.taiwanEnd, today) });
    await spend(db, today, TAIWAN_CARD);
    const cat = await categoryIds(db);
    must(await db.rpc("save_cash_withdrawal", { p_id: null, p_date: iso(boardDays.taiwanStart, today), p_currency: "TWD", p_local: 500000, p_home: 12240, p_note: null }));
    for (const [name, c, local, day] of TAIWAN_CASH) {
      must(await db.rpc("save_expense", { p_name: name, p_amount_pence: 1, p_category_id: cat(c), p_date: iso(day, today), p_paid_with: "cash", p_cash_currency: "TWD", p_cash_amount: local * 100 }));
    }
  });
}

/**
 * trip-coming: Lisbon coming up with no budget (H2-1); Japan coming up, £1,100 of £2,000 saved and behind
 * (its budget set 60 days ago, H2-3), flights booked and paid; and Taiwan on its first day with a £1,930
 * budget and nothing spent (H3-19, and where H3-7 and H3-8 add a cost).
 */
export async function seedTripComing(stack: Stack, admin: SupabaseClient, today: IsoDate = realToday()): Promise<SeededUser> {
  return seeded(stack, admin, async (u) => {
    await fillSkippedSetup(stack, admin, u, today);
    const db = await clientFor(stack, u);
    await insertTrip(db, { name: "Lisbon", flag: "🇵🇹", start_date: iso(158, today), end_date: iso(161, today) });
    const fund = (must(await db.from("funds").insert({ name: "Japan", kind: "trip", opening_pence: 110000, target_pence: 200000, target_date: iso(45, today) }).select("id").single()) as { id: string }).id;
    const japan = await insertTrip(db, { name: "Japan", flag: "🇯🇵", start_date: iso(45, today), end_date: iso(59, today), budget_pence: 200000, fund_id: fund, budget_set_on: iso(-60, today) });
    // Flights booked and paid, linked to the expense that paid them (FX3).
    const cat = await categoryIds(db);
    const paid = must(await db.rpc("save_expense", { p_name: "Flights to Tokyo", p_amount_pence: 50000, p_category_id: cat("Transport"), p_date: iso(-20, today) })) as string;
    must(await db.from("transactions").update({ trip_id: japan, trip_override: true }).eq("id", paid));
    must(await db.from("trip_costs").insert({ trip_id: japan, name: "Flights", planned_pence: 50000, paid_pence: 50000, booked: true, transaction_id: paid }));
    await insertTrip(db, { name: "Taiwan", flag: "🇹🇼", start_date: today, end_date: iso(42, today), budget_pence: 193000 });
  });
}

/**
 * trip-ended with more spending on Taiwan's 20th or 35th day: `low` leaves £140 of the £1,930 spending money
 * by day 30 (H3-9, on the test clock); `over` takes it £86.40 over (H4-4, and H3-10 on its last day).
 */
export async function seedTripSpentMore(stack: Stack, admin: SupabaseClient, how: "low" | "over", today: IsoDate = realToday()): Promise<SeededUser> {
  const tw = -(boardDays.taiwanEnd + 1);
  return seeded(stack, admin, async (u) => {
    await fillExistingUser(stack, admin, u, today, tw);
    const db = await clientFor(stack, u);
    const start = boardDays.taiwanStart + tw;
    // low: £1,790 of the £1,930 spent by day 30. over: £2,026.40 in all, £86.40 over the £3,230.
    await spend(db, today, how === "low" ? [["Hualien tour", "Eating out & Socialising", 52586, start + 19]] : [["Hualien tour", "Eating out & Socialising", 24460, start + 34]]);
    // low is shot on day 30 (the test clock): spending dated after it hasn't happened yet, so it goes,
    // or the trip would count it and show H3-10's over-budget state instead of H3-9.
    if (how === "low") {
      must(await db.from("transactions").delete().gt("date", iso(start + 29, today)));
      // H3-9's plan has £1,930 of spending money: its flights at the £700 estimate.
      must(await db.from("trip_costs").update({ paid_pence: 70000 }).eq("name", "Flights"));
    }
  });
}

/** trip-answered: trip-ended with its money moved to Emergency savings and its cash kept (H4-3c, H4-5b). */
export async function seedTripAnswered(stack: Stack, admin: SupabaseClient, today: IsoDate = realToday()): Promise<SeededUser> {
  return seeded(stack, admin, async (u) => {
    await fillExistingUser(stack, admin, u, today, -(boardDays.taiwanEnd + 1));
    const db = await clientFor(stack, u);
    const trip = must(await db.from("trips").select("id").eq("name", "Taiwan").single()) as { id: string };
    const emergency = must(await db.from("funds").select("id").eq("name", "Emergency savings").single()) as { id: string };
    must(await db.rpc("move_trip_leftover", { p_trip_id: trip.id, p_to_fund_id: emergency.id, p_today: today }));
    must(await db.rpc("answer_trip_cash", { p_trip_id: trip.id, p_currency: "TWD", p_answer: "kept", p_category_id: null, p_today: today, p_name: null }));
  });
}
