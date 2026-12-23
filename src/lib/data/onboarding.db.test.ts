import { afterEach, describe, expect, it } from "vitest";
import { admin, createSignedInUser, deleteUser, queryAsPostgres, type TestUser } from "@/db/testClients";
import { realToday } from "@/db/testDates";
import { addDays } from "@/lib/calc";
import { completeOnboarding, hasBudget, type OnboardingInput } from "./onboarding";

let user: TestUser | undefined;
afterEach(async () => {
  await deleteUser(user);
  user = undefined;
});

const setup: OnboardingInput = {
  incomePence: 600000,
  startDay: 25,
  savingsPence: 50000,
  categories: [
    { name: "Rent", kind: "need", amountPence: 150000 },
    { name: "Groceries", kind: "need", amountPence: 40000 },
    { name: "Eating out", kind: "want", amountPence: 20000 },
  ],
  funds: [
    { name: "Holiday", amountPence: 30000, alreadySavedPence: 20000 },
    { name: "Rainy day", amountPence: 20000, alreadySavedPence: 0 },
  ],
};

async function rows(u: TestUser) {
  const [profile, periods, categories, allocations, funds, prompts] = await Promise.all([
    admin.from("profiles").select("budget_start_day").eq("user_id", u.id).single(),
    admin.from("budget_periods").select("*").eq("user_id", u.id),
    admin.from("categories").select("id, name, kind").eq("user_id", u.id),
    admin.from("allocations").select("period_id, category_id, amount_pence").eq("user_id", u.id),
    admin.from("funds").select("id, name, opening_pence").eq("user_id", u.id),
    admin.from("savings_prompts").select("period_id, status, split").eq("user_id", u.id),
  ]);
  for (const r of [profile, periods, categories, allocations, funds, prompts]) if (r.error) throw r.error;
  return {
    startDay: profile.data!.budget_start_day,
    periods: periods.data!,
    categories: categories.data!,
    allocations: allocations.data!,
    funds: funds.data!,
    prompts: prompts.data!,
  };
}

describe("complete_onboarding", () => {
  it("runs as the caller (RLS applies) and only signed-in users may call it", () => {
    const [row] = queryAsPostgres<{ definer: boolean; anon: boolean; authenticated: boolean; public: boolean }>(`
      select p.prosecdef as definer,
             has_function_privilege('anon', p.oid, 'execute') as anon,
             has_function_privilege('authenticated', p.oid, 'execute') as authenticated,
             exists (select 1 from aclexplode(p.proacl) a where a.grantee = 0 and a.privilege_type = 'EXECUTE') as public
      from pg_proc p where p.proname = 'complete_onboarding' and p.pronamespace = 'public'::regnamespace`);
    expect(row).toEqual({ definer: false, anon: false, authenticated: true, public: false });
  });
});

// Valid arguments for calling the function directly, bypassing the TS layer. Wed 25 Nov 2026 is a
// working day, so it is the start day's date whatever the payday rule.
const rpcArgs = {
  p_start_day: 25,
  p_start: "2026-11-25",
  p_end: "2026-12-24",
  p_income_pence: 600000,
  p_savings_pence: 0,
  p_categories: [{ name: "Rent", kind: "need", amount_pence: 150000 }],
  p_funds: [] as unknown[],
};

describe("complete_onboarding called directly", () => {
  const cases: [string, Partial<typeof rpcArgs> | Record<string, unknown>][] = [
    ["null categories", { p_categories: null }],
    ["categories not an array", { p_categories: { name: "Rent" } }],
    ["null funds", { p_funds: null }],
    ["no categories", { p_categories: [] }],
    [
      "51 categories",
      { p_categories: Array.from({ length: 51 }, (_, i) => ({ name: `C${i}`, kind: "need", amount_pence: 1 })) },
    ],
    ["21 funds", { p_funds: Array.from({ length: 21 }, (_, i) => ({ name: `F${i}`, amount_pence: 0, already_saved_pence: 0 })) }],
    ["a null category amount", { p_categories: [{ name: "Rent", kind: "need", amount_pence: null }] }],
    ["a negative category amount", { p_categories: [{ name: "Rent", kind: "need", amount_pence: -1 }] }],
    [
      "a negative fund amount",
      { p_savings_pence: 0, p_funds: [{ name: "A", amount_pence: -5, already_saved_pence: 0 }, { name: "B", amount_pence: 5, already_saved_pence: 0 }] },
    ],
    ["a null already-saved amount", { p_funds: [{ name: "A", amount_pence: 0, already_saved_pence: null }] }],
    ["an end before the start", { p_end: "2026-11-24" }],
    ["a start that is not the start day", { p_start: "2026-11-24" }],
    ["a category name over 50 characters", { p_categories: [{ name: "x".repeat(51), kind: "need", amount_pence: 1 }] }],
    ["a fund name over 50 characters", { p_funds: [{ name: "x".repeat(51), amount_pence: 0, already_saved_pence: 0 }] }],
    ["income over £10m", { p_income_pence: 1_000_000_001 }],
    ["an allocation over £10m", { p_categories: [{ name: "Rent", kind: "need", amount_pence: 1_000_000_001 }] }],
  ];

  it.each(cases)("refuses %s and writes nothing", async (_, override) => {
    user = await createSignedInUser("onboard");
    const { error } = await user.client.rpc("complete_onboarding", { ...rpcArgs, ...override });
    expect(error).not.toBeNull();
    const r = await rows(user);
    expect(r.startDay).toBe(1);
    expect(r.periods).toEqual([]);
    expect(r.categories).toEqual([]);
  });

  it("accepts a start day of 31 in a 30-day month as the month's last day", async () => {
    user = await createSignedInUser("onboard");
    const { error } = await user.client.rpc("complete_onboarding", {
      ...rpcArgs,
      p_start_day: 31,
      p_start: "2026-11-30",
      p_end: "2026-12-30",
    });
    expect(error).toBeNull();
  });
});

/**
 * A user whose payday never moves: these tests are about what onboarding writes, on a start day
 * (Sun 25 Oct 2026) that 'before', the default, would move. The move is tested below.
 */
async function unmovedUser(label = "onboard"): Promise<TestUser> {
  const u = await createSignedInUser(label);
  const { error } = await u.client.from("profiles").update({ nonworking_rule: "none" }).eq("user_id", u.id);
  if (error) throw error;
  return u;
}

describe("completeOnboarding", () => {
  it("creates the start day, period, categories, allocations, funds and a waiting savings split", async () => {
    user = await unmovedUser();
    expect(await hasBudget(user.client)).toBe(false);

    await completeOnboarding(user.client, setup, "2026-11-21");

    const r = await rows(user);
    expect(r.startDay).toBe(25);
    expect(r.periods).toHaveLength(1);
    const period = r.periods[0];
    expect(period).toMatchObject({
      start_date: "2026-10-25",
      end_date: "2026-11-24",
      income_pence: 600000,
      savings_pence: 50000,
      unassigned_carry_pence: 0,
    });

    const nameOf = new Map(r.categories.map((c) => [c.id, c.name]));
    expect(r.categories.map((c) => [c.name, c.kind]).sort()).toEqual([
      ["Eating out", "want"],
      ["Groceries", "need"],
      ["Rent", "need"],
    ]);
    expect(r.allocations.every((a) => a.period_id === period.id)).toBe(true);
    expect(Object.fromEntries(r.allocations.map((a) => [nameOf.get(a.category_id), a.amount_pence]))).toEqual({
      Rent: 150000,
      Groceries: 40000,
      "Eating out": 20000,
    });
    expect(r.allocations.reduce((s, a) => s + a.amount_pence, 0)).toBe(210000);

    const fund = (name: string) => r.funds.find((f) => f.name === name)!;
    expect(fund("Holiday").opening_pence).toBe(20000);
    expect(fund("Rainy day").opening_pence).toBe(0);

    expect(r.prompts).toEqual([
      {
        period_id: period.id,
        status: "waiting",
        split: { [fund("Holiday").id]: 30000, [fund("Rainy day").id]: 20000 },
      },
    ]);
    expect(await hasBudget(user.client)).toBe(true);
  });

  it("creates no savings prompt when nothing is saved each period, but keeps funds' already-saved balances", async () => {
    user = await unmovedUser();
    await completeOnboarding(
      user.client,
      { ...setup, savingsPence: 0, funds: [{ name: "Rainy day", amountPence: 0, alreadySavedPence: 90000 }] },
      "2026-11-21",
    );
    const r = await rows(user);
    expect(r.periods[0].savings_pence).toBe(0);
    expect(r.prompts).toEqual([]);
    expect(r.funds.map((f) => [f.name, f.opening_pence])).toEqual([["Rainy day", 90000]]);
  });

  it("refuses a second submit and creates nothing more", async () => {
    user = await unmovedUser();
    await completeOnboarding(user.client, setup, "2026-11-21");
    await expect(completeOnboarding(user.client, setup, "2026-11-22")).rejects.toThrow(/already/i);
    const r = await rows(user);
    expect(r.periods).toHaveLength(1);
    expect(r.categories).toHaveLength(3);
    expect(r.allocations).toHaveLength(3);
    expect(r.funds).toHaveLength(2);
    expect(r.prompts).toHaveLength(1);
  });

  it("two concurrent submits create one budget", async () => {
    user = await unmovedUser();
    const results = await Promise.allSettled([
      completeOnboarding(user.client, setup, "2026-11-21"),
      completeOnboarding(user.client, setup, "2026-11-21"),
    ]);
    expect(results.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    const r = await rows(user);
    expect(r.periods).toHaveLength(1);
    expect(r.categories).toHaveLength(3);
    expect(r.funds).toHaveLength(2);
  });

  it("is all or nothing: a failure after the start day and period are written leaves nothing", async () => {
    user = await unmovedUser();
    // A duplicate category name passes the function's pre-checks and fails on
    // the categories insert, after the profile update and the period insert.
    const { error } = await user.client.rpc("complete_onboarding", {
      ...rpcArgs,
      p_categories: [
        { name: "Rent", kind: "need", amount_pence: 100 },
        { name: "Rent", kind: "want", amount_pence: 100 },
      ],
    });
    expect(error?.code).toBe("23505");
    const r = await rows(user);
    expect(r.startDay).toBe(1);
    expect(r.periods).toEqual([]);
    expect(r.categories).toEqual([]);
    expect(r.allocations).toEqual([]);
    expect(r.funds).toEqual([]);
    expect(r.prompts).toEqual([]);
  });

  it("does not touch another user's data", async () => {
    user = await unmovedUser();
    const other = await unmovedUser("onboard-other");
    try {
      await completeOnboarding(other.client, setup, "2026-11-21");
      await completeOnboarding(user.client, setup, "2026-11-21");
      expect((await rows(user)).periods).toHaveLength(1);
      expect((await rows(other)).periods).toHaveLength(1);
    } finally {
      await deleteUser(other);
    }
  });
});

// R122 for everyone (David, 21 Dec): the first budget starts on the payday the rule gives, and the
// database refuses one that doesn't. Fixed dates: the weekdays are the point; nothing checks today.
describe("onboarding on a payday that moves", () => {
  async function signIn(patch: Record<string, unknown> = {}): Promise<TestUser> {
    user = await createSignedInUser("onboard-moved");
    const { error } = await user.client.from("profiles").update(patch).eq("user_id", user.id);
    if (error) throw error;
    return user;
  }
  const attempt = (u: TestUser, args: Partial<typeof rpcArgs>) => u.client.rpc("complete_onboarding", { ...rpcArgs, ...args });

  it("paid on the 25th: Sun 25 Oct 2026 moves back to Fri 23 Oct", async () => {
    const u = await signIn();
    await completeOnboarding(u.client, setup, "2026-11-21");
    expect((await rows(u)).periods[0]).toMatchObject({ start_date: "2026-10-23", end_date: "2026-11-24" });
  });

  it("refuses the unmoved weekend date with 'before', and takes it with 'none'", async () => {
    const before = await signIn();
    const refused = await attempt(before, { p_start: "2026-10-25", p_end: "2026-11-24" });
    expect(refused.error?.code).toBe("22023");
    await deleteUser(before);
    const none = await signIn({ nonworking_rule: "none" });
    expect((await attempt(none, { p_start: "2026-10-25", p_end: "2026-11-24" })).error).toBeNull();
  });

  it("'after' moves Sun 25 Oct forward to Mon 26 Oct", async () => {
    const u = await signIn({ nonworking_rule: "after" });
    expect((await attempt(u, { p_start: "2026-10-23", p_end: "2026-11-24" })).error?.code).toBe("22023");
    expect((await attempt(u, { p_start: "2026-10-26", p_end: "2026-11-24" })).error).toBeNull();
  });

  it("paid on the 1st: Sat 1 May 2027 moves into April, Fri 30 Apr", async () => {
    const u = await signIn();
    expect((await attempt(u, { p_start_day: 1, p_start: "2027-04-30", p_end: "2027-05-31" })).error).toBeNull();
  });

  it("St Andrew's Day moves a Scottish payday on the 30th to Fri 27 Nov 2026, not an English one", async () => {
    const scot = await signIn({ holiday_region: "scotland" });
    expect((await attempt(scot, { p_start_day: 30, p_start: "2026-11-30", p_end: "2026-12-29" })).error?.code).toBe("22023");
    expect((await attempt(scot, { p_start_day: 30, p_start: "2026-11-27", p_end: "2026-12-29" })).error).toBeNull();
    await deleteUser(scot);
    const eng = await signIn();
    expect((await attempt(eng, { p_start_day: 30, p_start: "2026-11-27", p_end: "2026-12-29" })).error?.code).toBe("22023");
  });

  it("a budget not in £ moves for weekends only: St Andrew's Day doesn't count", async () => {
    const u = await signIn({ holiday_region: "scotland", currency: "TWD" });
    expect((await attempt(u, { p_start_day: 30, p_start: "2026-11-30", p_end: "2026-12-29" })).error).toBeNull();
  });
});

// Task 7 (0044). A3 picks categories without amounts, so a category may come with none; and R120: set
// up between paydays, the first budget starts today and ends the day before the next payday.
describe("setup's first budget (0044)", () => {
  /** A user paid on the day of the month ten days from today, never moved, so today is between paydays. */
  async function betweenPaydays() {
    const u = await unmovedUser("onboard-late");
    const today = realToday();
    // A payday 10 days on, or 14 when that would be the 29th–31st (a short month would cut those
    // short): always a day of 28 or less, so these tests check something every day of the year.
    const ten = addDays(today, 10);
    const nextPayday = Number(ten.slice(8, 10)) > 28 ? addDays(today, 14) : ten;
    const day = Number(nextPayday.slice(8, 10));
    return { u, today, nextPayday, day };
  }

  it("a category with no amount is made, with no allocation (A3: amounts come later)", async () => {
    user = await createSignedInUser("onboard");
    const { error } = await user.client.rpc("complete_onboarding", {
      ...rpcArgs,
      p_categories: [
        { name: "Rent", kind: "need", amount_pence: 0 },
        { name: "Gifts", kind: "want", amount_pence: 2000 },
      ],
    });
    expect(error).toBeNull();
    const r = await rows(user);
    expect(r.categories.map((c) => c.name).sort()).toEqual(["Gifts", "Rent"]);
    expect(r.allocations.map((a) => a.amount_pence)).toEqual([2000]);
  });

  it("R120: between paydays, the first budget starts today and ends the day before the next payday", async () => {
    const { u, today, nextPayday, day } = await betweenPaydays();
    user = u;
    expect(day).toBeLessThanOrEqual(28);
    const { error } = await u.client.rpc("complete_onboarding", { ...rpcArgs, p_start_day: day, p_start: today, p_end: addDays(nextPayday, -1) });
    expect(error).toBeNull();
    const r = await rows(u);
    expect(r.periods.map((p) => [p.start_date, p.end_date])).toEqual([[today, addDays(nextPayday, -1)]]);
  });

  it("refuses a late start that isn't today, or a first budget that runs past the next payday", async () => {
    const { u, today, nextPayday, day } = await betweenPaydays();
    user = u;
    expect(day).toBeLessThanOrEqual(28);
    const early = await u.client.rpc("complete_onboarding", { ...rpcArgs, p_start_day: day, p_start: addDays(today, -5), p_end: addDays(nextPayday, -1) });
    expect(early.error?.message).toMatch(/not a period/);
    const long = await u.client.rpc("complete_onboarding", { ...rpcArgs, p_start_day: day, p_start: today, p_end: addDays(nextPayday, 3) });
    expect(long.error?.message).toMatch(/not a period/);
    expect((await rows(u)).periods).toEqual([]);
  });
});
