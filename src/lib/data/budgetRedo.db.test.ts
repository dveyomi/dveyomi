import { afterEach, describe, expect, it } from "vitest";
import { datesFrom } from "@/db/testDates";
import { createSignedInUser, deleteUser, type TestUser } from "@/db/testClients";
import { loadStartsShort } from "./budget";
import { categoriesInUse, markShortSeen, removeCategoryFromBudget, spentThisBudget } from "./budgetEdit";
import { createCategory } from "./category";
import { createTransaction } from "./transactions";
import type { Db } from "./types";

// Task 8c's reads for the Budget tab: which categories' ⋯ offers Remove from budget (R138, D2o),
// what one spent (D1r's toast), and whether the budget starts short and has shown its roll (R112, R113).

const at = datesFrom("2026-12-22");
const TODAY = at("2026-12-22");
const users: TestUser[] = [];
afterEach(async () => {
  await Promise.all(users.splice(0).map((u) => deleteUser(u)));
});
const db = (u: TestUser) => u.client as unknown as Db;

/** Last budget (1–30 Nov) and this one (1–31 Dec). Grocery has spending; Pets has nothing; Gym has a recurring payment. */
async function seed() {
  const u = await createSignedInUser("redo");
  users.push(u);
  const set = await u.client.from("profiles").update({ budget_start_day: 1 }).eq("user_id", u.id);
  if (set.error) throw set.error;
  const grocery = await createCategory(db(u), { name: "Grocery", kind: "need" });
  const pets = await createCategory(db(u), { name: "Pets", kind: "want" });
  const gym = await createCategory(db(u), { name: "Gym", kind: "want" });
  const holiday = await createCategory(db(u), { name: "Holiday", kind: "want" });
  const { data: periods, error } = await u.client
    .from("budget_periods")
    .insert([
      { start_date: at("2026-11-01"), end_date: at("2026-11-30"), income_pence: 300000, savings_pence: 0 },
      { start_date: at("2026-12-01"), end_date: at("2026-12-31"), income_pence: 300000, savings_pence: 0 },
    ])
    .select("id, start_date")
    .order("start_date");
  if (error) throw error;
  const [nov, dec] = periods;
  const a = await u.client.from("allocations").insert([
    { period_id: nov.id, category_id: holiday, amount_pence: 10000 },
    { period_id: dec.id, category_id: grocery, amount_pence: 40000 },
    { period_id: dec.id, category_id: pets, amount_pence: 5000 },
    { period_id: dec.id, category_id: gym, amount_pence: 3000 },
  ]);
  if (a.error) throw a.error;
  await createTransaction(db(u), { name: "Tesco", amountPence: 31243, date: at("2026-12-07"), categoryId: grocery });
  await createTransaction(db(u), { name: "Old shop", amountPence: 1000, date: at("2026-11-07"), categoryId: grocery });
  const r = await u.client.from("recurring_rules").insert({ name: "Gym", category_id: gym, anchor_date: at("2026-12-28"), frequency: "monthly" });
  if (r.error) throw r.error;
  return { u, grocery, pets, gym, holiday, nov: nov.id as string, dec: dec.id as string, decStart: dec.start_date as string };
}

describe("categoriesInUse (R138: Remove from budget, never Delete, once anything is logged)", () => {
  it("counts an expense, a recurring payment or an earlier budget's amount; not a category with nothing", async () => {
    const { u, grocery, pets, gym, holiday, decStart } = await seed();
    const used = await categoriesInUse(db(u), decStart);
    expect([...used].sort()).toEqual([grocery, gym, holiday].sort());
    expect(used.has(pets)).toBe(false);
  });
});

describe("spentThisBudget (D1r: Its £312.43 spent still counts)", () => {
  it("is this budget's spending only, and still counts once it's removed", async () => {
    const { u, grocery } = await seed();
    expect(await spentThisBudget(db(u), TODAY, grocery)).toBe(31243);
    await removeCategoryFromBudget(db(u), TODAY, grocery);
    expect(await spentThisBudget(db(u), TODAY, grocery)).toBe(31243);
  });
});

describe("loadStartsShort and markShortSeen (R112, R113)", () => {
  it("is null without an overspend carried in", async () => {
    const { u, decStart } = await seed();
    expect(await loadStartsShort(db(u), decStart)).toBeNull();
  });

  it("reads the overspend taken from this budget, first open until the roll is marked, once", async () => {
    const { u, nov, dec, decStart } = await seed();
    const c = await u.client.from("carry_adjustments").insert({ period_id: dec, source_period_id: nov, reason: "overspend", amount_pence: -8420 });
    if (c.error) throw c.error;
    expect(await loadStartsShort(db(u), decStart)).toEqual({ pence: 8420, firstOpen: true });
    await markShortSeen(db(u), TODAY);
    expect(await loadStartsShort(db(u), decStart)).toEqual({ pence: 8420, firstOpen: false });
    const { data } = await u.client.from("budget_periods").select("short_seen_at").eq("id", dec).single();
    await markShortSeen(db(u), TODAY);
    const again = await u.client.from("budget_periods").select("short_seen_at").eq("id", dec).single();
    expect(again.data!.short_seen_at).toBe(data!.short_seen_at);
  });
});
