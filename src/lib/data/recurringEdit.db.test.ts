import { afterEach, describe, expect, it } from "vitest";
import { admin, createSignedInUser, deleteUser, queryAsPostgres, type TestUser } from "@/db/testClients";
import { datesFrom } from "@/db/testDates";
import { amountOn } from "@/lib/calc";
import { groupRules } from "@/components/recurringLines";
import { createCategory } from "./category";
import {
  acceptDetection,
  createRule,
  deleteRule,
  dismissDetection,
  generateDue,
  loadDetections,
  loadPaymentOptions,
  loadUpcoming,
  NextAlreadyAddedError,
  skipDate,
  loadRecurringView,
  RecurringChangedError,
  RuleNotFoundError,
  saveRule,
  undoDismissDetection,
  undoMakeRecurring,
} from "./recurring";
import { createTransaction } from "./transactions";

// E6y / E6n undo, E7 save and delete. Dates are written around 16 Dec 2026 and moved to the real today,
// because save_recurring_rule and delete_recurring_rule refuse a today more than a day away.
const at = datesFrom("2026-12-16");
const TODAY = at("2026-12-16");
const noon = (d: string) => new Date(`${d}T12:00:00Z`);
const LONDON = "Europe/London";

const users: TestUser[] = [];
afterEach(async () => {
  await Promise.all(users.splice(0).map((u) => deleteUser(u)));
});

async function signIn(): Promise<TestUser> {
  const u = await createSignedInUser("recurring-edit");
  users.push(u);
  return u;
}

/** Three monthly Netflix payments, £10.99, the last a month before today. */
async function netflix() {
  const u = await signIn();
  const cat = await createCategory(u.client, { name: "Subscription", kind: "want" });
  const ids: string[] = [];
  for (const d of [at("2026-09-20"), at("2026-10-20"), at("2026-11-20")]) {
    ids.push(await createTransaction(u.client, { name: "Netflix", amountPence: 1099, date: d, categoryId: cat }));
  }
  return { u, cat, ids };
}

async function snapshot(u: TestUser) {
  const t = await u.client.from("transactions").select("id, name, date, amount_pence, unchecked, source, recurring_rule_id, category_id").order("date").order("id");
  const r = await u.client.from("recurring_rules").select("id");
  const p = await u.client.from("recurring_prices").select("id");
  const d = await u.client.from("recurring_dismissals").select("name_key");
  return { txns: t.data, rules: r.data, prices: p.data, dismissals: d.data };
}

describe("the suggestion card's figures (E6)", () => {
  it("gives the amount, the three dates and the next date", async () => {
    const { u } = await netflix();
    const [s] = await loadDetections(u.client, TODAY);
    expect(s).toEqual({
      name: "Netflix",
      nameKey: "netflix",
      frequency: "monthly",
      amountPence: 1099,
      dates: [at("2026-09-20"), at("2026-10-20"), at("2026-11-20")],
      nextDate: await expectedNext(at("2026-11-20")),
    });
  });
});

/** The monthly date after `d` (the same day next month, or the month's last day). */
async function expectedNext(d: string): Promise<string> {
  const { nextDue } = await import("@/lib/calc");
  return nextDue({ frequency: "monthly", anchorDate: d, endDate: null, pausedUntil: null, skippedDates: [] }, at("2026-11-21"))!;
}

describe("Undo after Yes, add it (E6y)", () => {
  it("puts every row back exactly as it was, and the card comes back", async () => {
    const { u } = await netflix();
    const before = await snapshot(u);
    const ruleId = await acceptDetection(u.client, "netflix", TODAY);
    expect(await loadDetections(u.client, TODAY)).toEqual([]);
    await undoMakeRecurring(u.client, ruleId);
    expect(await snapshot(u)).toEqual(before);
    expect((await loadDetections(u.client, TODAY)).map((s) => s.name)).toEqual(["Netflix"]);
  });

  it("also removes a payment the app added since, while it is still unchecked", async () => {
    const { u } = await netflix();
    const before = await snapshot(u);
    const ruleId = await acceptDetection(u.client, "netflix", TODAY);
    // A month on, the hourly job adds 20 Dec's payment.
    expect(await generateDue(u.client, u.id, LONDON, noon(at("2026-12-21")))).toBe(1);
    await undoMakeRecurring(u.client, ruleId);
    expect(await snapshot(u)).toEqual(before);
  });

  it("refuses once a payment it added has been checked (it is a real expense now)", async () => {
    const { u } = await netflix();
    const ruleId = await acceptDetection(u.client, "netflix", TODAY);
    await generateDue(u.client, u.id, LONDON, noon(at("2026-12-21")));
    await u.client.from("transactions").update({ unchecked: false }).eq("recurring_rule_id", ruleId).eq("source", "recurring");
    await expect(undoMakeRecurring(u.client, ruleId)).rejects.toBeInstanceOf(RecurringChangedError);
    expect((await u.client.from("recurring_rules").select("id")).data).toHaveLength(1);
  });

  it("leaves another user's payment alone", async () => {
    const mine = await netflix();
    const theirs = await netflix();
    const theirRule = await acceptDetection(theirs.u.client, "netflix", TODAY);
    await expect(undoMakeRecurring(mine.u.client, theirRule)).rejects.toBeInstanceOf(RuleNotFoundError);
    expect((await theirs.u.client.from("recurring_rules").select("id")).data).toHaveLength(1);
  });

  it("refuses a caller who isn't signed in", async () => {
    const { u } = await netflix();
    const ruleId = await acceptDetection(u.client, "netflix", TODAY);
    const { error } = await admin.rpc("undo_make_recurring", { p_rule_id: ruleId });
    expect(error?.code).toBe("42501");
  });
});

describe("Undo after No (E6n)", () => {
  it("forgets the answer, so the card comes back and nothing else changed", async () => {
    const { u } = await netflix();
    const before = await snapshot(u);
    await dismissDetection(u.client, "netflix");
    expect(await loadDetections(u.client, TODAY)).toEqual([]);
    await undoDismissDetection(u.client, "netflix");
    expect(await snapshot(u)).toEqual(before);
    expect((await loadDetections(u.client, TODAY)).map((s) => s.name)).toEqual(["Netflix"]);
  });

  it("only forgets the caller's own answer", async () => {
    const mine = await netflix();
    const theirs = await netflix();
    await dismissDetection(theirs.u.client, "netflix");
    await undoDismissDetection(mine.u.client, "netflix");
    expect(await loadDetections(theirs.u.client, TODAY)).toEqual([]);
  });
});

/** A monthly £10.99 payment from `anchor`. */
async function withRule(anchor = at("2026-12-20")) {
  const u = await signIn();
  const cat = await createCategory(u.client, { name: "Subscription", kind: "want" });
  const other = await createCategory(u.client, { name: "Fun", kind: "want" });
  const ruleId = await createRule(u.client, { name: "Netflix", categoryId: cat, fundId: null, frequency: "monthly", anchorDate: anchor, amountPence: 1099 });
  return { u, cat, other, ruleId };
}

const ruleRow = async (u: TestUser, id: string) =>
  (await u.client.from("recurring_rules").select("name, category_id, frequency, anchor_date, generated_through, debt_id, fund_id, recurring_prices(effective_from, amount_pence)").eq("id", id).single()).data;

describe("Save on a payment (E7)", () => {
  it("renames it, moves its category and changes the amount from its next payment", async () => {
    const { u, other, ruleId } = await withRule();
    await saveRule(u.client, {
      id: ruleId,
      today: TODAY,
      timezone: LONDON,
      now: noon(TODAY),
      name: "Netflix Premium",
      categoryId: other,
      fundId: null,
      debtId: null,
      frequency: "monthly",
      nextDate: at("2026-12-20"),
      amountPence: 1799,
    });
    const row = await ruleRow(u, ruleId);
    expect(row).toMatchObject({ name: "Netflix Premium", category_id: other, anchor_date: at("2026-12-20") });
    expect(row!.recurring_prices).toEqual([{ effective_from: at("2026-12-20"), amount_pence: 1799 }]);
  });

  it("keeps past payments' amounts: a new price starts after what was already added", async () => {
    const { u, ruleId } = await withRule(at("2026-11-20"));
    await generateDue(u.client, u.id, LONDON, noon(TODAY));
    const next = (await loadRecurringView(u.client, TODAY)).rules[0].nextDue!;
    await saveRule(u.client, { id: ruleId, today: TODAY, timezone: LONDON, now: noon(TODAY), name: "Netflix", categoryId: (await ruleRow(u, ruleId))!.category_id, fundId: null, debtId: null, frequency: "monthly", nextDate: next, amountPence: 1299 });
    const prices = (await ruleRow(u, ruleId))!.recurring_prices.sort((a, b) => a.effective_from.localeCompare(b.effective_from));
    expect(prices).toEqual([
      { effective_from: at("2026-11-20"), amount_pence: 1099 },
      { effective_from: next, amount_pence: 1299 },
    ]);
    expect((await u.client.from("transactions").select("amount_pence").eq("recurring_rule_id", ruleId)).data).toEqual([{ amount_pence: 1099 }]);
  });

  it("a new next payment date or how often starts the schedule again from that date", async () => {
    const { u, cat, ruleId } = await withRule(at("2026-11-20"));
    await generateDue(u.client, u.id, LONDON, noon(TODAY));
    await saveRule(u.client, { id: ruleId, today: TODAY, timezone: LONDON, now: noon(TODAY), name: "Netflix", categoryId: cat, fundId: null, debtId: null, frequency: "weekly", nextDate: at("2026-12-23"), amountPence: 1099 });
    const [item] = (await loadRecurringView(u.client, TODAY)).rules;
    expect(item.frequency).toBe("weekly");
    expect(item.nextDue).toBe(at("2026-12-23"));
    // The payment already added stays where it was.
    expect((await u.client.from("transactions").select("date").eq("recurring_rule_id", ruleId)).data).toEqual([{ date: at("2026-11-20") }]);
  });

  it("refuses a next payment in the past", async () => {
    const { u, cat, ruleId } = await withRule();
    await expect(
      saveRule(u.client, { id: ruleId, today: TODAY, timezone: LONDON, now: noon(TODAY), name: "Netflix", categoryId: cat, fundId: null, debtId: null, frequency: "monthly", nextDate: at("2026-12-10"), amountPence: 1099 }),
    ).rejects.toMatchObject({ code: "22023" });
  });

  it("links it to a debt, and refuses another user's category or debt", async () => {
    const { u, cat, ruleId } = await withRule();
    const debt = (await u.client.from("debts").insert({ name: "Clearpay · Zara", owed_pence: 16000 }).select("id").single()).data!.id;
    await saveRule(u.client, { id: ruleId, today: TODAY, timezone: LONDON, now: noon(TODAY), name: "Netflix", categoryId: cat, fundId: null, debtId: debt, frequency: "monthly", nextDate: at("2026-12-20"), amountPence: 1099 });
    expect((await ruleRow(u, ruleId))!.debt_id).toBe(debt);
    const theirs = await withRule();
    await expect(
      saveRule(u.client, { id: ruleId, today: TODAY, timezone: LONDON, now: noon(TODAY), name: "Netflix", categoryId: theirs.cat, fundId: null, debtId: null, frequency: "monthly", nextDate: at("2026-12-20"), amountPence: 1099 }),
    ).rejects.toMatchObject({ code: "23503" });
    await expect(
      saveRule(theirs.u.client, { id: ruleId, today: TODAY, timezone: LONDON, now: noon(TODAY), name: "Mine now", categoryId: theirs.cat, fundId: null, debtId: null, frequency: "monthly", nextDate: at("2026-12-20"), amountPence: 1099 }),
    ).rejects.toBeInstanceOf(RuleNotFoundError);
    expect((await ruleRow(u, ruleId))!.name).toBe("Netflix");
  });

  it("refuses a today more than a day from the database's, and a caller who isn't signed in", async () => {
    const { u, cat, ruleId } = await withRule();
    await expect(
      saveRule(u.client, { id: ruleId, today: at("2026-12-01"), timezone: LONDON, now: noon(TODAY), name: "Netflix", categoryId: cat, fundId: null, debtId: null, frequency: "monthly", nextDate: at("2026-12-20"), amountPence: 1099 }),
    ).rejects.toMatchObject({ code: "22023" });
    const { error } = await admin.rpc("save_recurring_rule", {
      p_rule_id: ruleId,
      p_today: TODAY,
      p_name: "X",
      p_category_id: cat,
      p_frequency: "monthly",
      p_next_date: at("2026-12-20"),
      p_amount_pence: 100,
      p_reschedule: false,
    });
    expect(error?.code).toBe("42501");
  });
});

describe("Delete on a payment (E7)", () => {
  it("removes one that never added a payment", async () => {
    const { u, ruleId } = await withRule();
    await deleteRule(u.client, ruleId, TODAY);
    expect((await u.client.from("recurring_rules").select("id")).data).toEqual([]);
  });

  it("ends one with payments, which stay as expenses, and it leaves the lists", async () => {
    const { u, ruleId } = await withRule(at("2026-11-20"));
    await generateDue(u.client, u.id, LONDON, noon(TODAY));
    await deleteRule(u.client, ruleId, TODAY);
    expect((await u.client.from("transactions").select("date").eq("recurring_rule_id", ruleId)).data).toEqual([{ date: at("2026-11-20") }]);
    const [item] = (await loadRecurringView(u.client, TODAY)).rules;
    expect(item.nextDue).toBeNull();
    expect(groupRules([item], TODAY)).toEqual([]);
    const upcoming = await loadUpcoming(u.client, TODAY);
    expect([...upcoming.due, ...upcoming.next].filter((d) => d.ruleId === ruleId)).toEqual([]);
    expect(await generateDue(u.client, u.id, LONDON, noon(at("2027-02-01")))).toBe(0);
  });

  it("leaves another user's payment alone, and refuses a caller who isn't signed in", async () => {
    const mine = await withRule();
    const theirs = await withRule();
    await expect(deleteRule(mine.u.client, theirs.ruleId, TODAY)).rejects.toBeInstanceOf(RuleNotFoundError);
    expect((await theirs.u.client.from("recurring_rules").select("id")).data).toHaveLength(1);
    const { error } = await admin.rpc("delete_recurring_rule", { p_rule_id: theirs.ruleId, p_today: TODAY });
    expect(error?.code).toBe("42501");
  });
});

describe("the new functions' grants", () => {
  it("run as the caller (RLS applies) and only signed-in users may call them", () => {
    const rows = queryAsPostgres<{ name: string; anon: boolean; authenticated: boolean; public: boolean; definer: boolean; config: string[] }>(
      `select p.proname as name,
              has_function_privilege('anon', p.oid, 'execute') as anon,
              has_function_privilege('authenticated', p.oid, 'execute') as authenticated,
              exists (select 1 from aclexplode(p.proacl) a where a.grantee = 0) as public,
              p.prosecdef as definer,
              p.proconfig as config
       from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'public' and p.proname in ('undo_make_recurring', 'save_recurring_rule', 'delete_recurring_rule')
       order by p.proname`,
    );
    const ok = { anon: false, authenticated: true, public: false, definer: false, config: ['search_path=""'] };
    expect(rows).toEqual([
      { name: "delete_recurring_rule", ...ok },
      { name: "save_recurring_rule", ...ok },
      { name: "undo_make_recurring", ...ok },
    ]);
  });
});

describe("what a payment's screen chooses from (E7, E8)", () => {
  it("gives the caller's categories with their look, funds, and debts not yet paid off; never another user's", async () => {
    const { u, cat } = await netflix();
    await u.client.from("categories").update({ icon: "film", colour: "3" }).eq("id", cat);
    const fund = await u.client.from("funds").insert({ name: "Emergency savings" }).select("id").single();
    const debt = await u.client.from("debts").insert({ name: "Clearpay · Zara", owed_pence: 16000 }).select("id").single();
    await u.client.from("debts").insert({ name: "Old loan", owed_pence: 100, paid_off_at: new Date().toISOString() });
    if (fund.error || debt.error) throw fund.error ?? debt.error;
    const other = await netflix();
    await other.u.client.from("funds").insert({ name: "Theirs" });

    const options = await loadPaymentOptions(u.client);
    expect(options.categories).toEqual([{ id: cat, name: "Subscription", kind: "want", icon: "film", colour: "3" }]);
    expect(options.funds).toEqual([{ id: fund.data.id, name: "Emergency savings" }]);
    expect(options.debts).toEqual([{ id: debt.data.id, name: "Clearpay · Zara" }]);
  });
});

const edit = (ruleId: string, categoryId: string, over: Partial<Parameters<typeof saveRule>[1]> = {}) => ({
  id: ruleId,
  today: TODAY,
  timezone: LONDON,
  now: noon(TODAY),
  name: "Netflix",
  categoryId,
  fundId: null,
  debtId: null,
  frequency: "monthly" as const,
  nextDate: at("2026-12-20"),
  amountPence: 1099,
  ...over,
});

describe("Fix round 1: amounts, skips and catching up on Save (E7)", () => {
  it("a new amount shows as the next payment's after a reload, and Save again keeps it", async () => {
    const { u, cat, ruleId } = await withRule(at("2026-11-20"));
    await generateDue(u.client, u.id, LONDON, noon(TODAY));
    await saveRule(u.client, edit(ruleId, cat, { amountPence: 1200 }));
    const [item] = (await loadRecurringView(u.client, TODAY)).rules;
    expect(item.nextDue).toBe(at("2026-12-20"));
    expect(item.nextPence).toBe(1200);
    // Save again with what the screen now shows: the £12 stays.
    await saveRule(u.client, edit(ruleId, cat, { name: "Netflix HD", amountPence: item.nextPence }));
    const [again] = (await loadRecurringView(u.client, TODAY)).rules;
    expect(amountOn(again.prices, at("2026-12-20"))).toBe(1200);
    expect(again.nextPence).toBe(1200);
  });

  it("moving the schedule drops prices dated after the new start: £150 from 1 Jan moved to 28 Dec at £160 is £160 from then on", async () => {
    const { u, cat } = await withRule();
    const ruleId = await createRule(u.client, { name: "Council tax", categoryId: cat, fundId: null, frequency: "monthly", anchorDate: at("2027-01-01"), amountPence: 15000 });
    await saveRule(u.client, edit(ruleId, cat, { name: "Council tax", nextDate: at("2026-12-28"), amountPence: 16000 }));
    const item = (await loadRecurringView(u.client, TODAY)).rules.find((r) => r.id === ruleId)!;
    expect(item.prices).toEqual([{ effectiveFrom: at("2026-12-28"), amountPence: 16000 }]);
    for (const d of [at("2026-12-28"), at("2027-01-28"), at("2027-02-28")]) expect(amountOn(item.prices, d)).toBe(16000);
  });

  it("a new amount without moving the schedule also replaces prices dated after it", async () => {
    const { u, cat, ruleId } = await withRule();
    await u.client.from("recurring_prices").insert({ rule_id: ruleId, effective_from: at("2027-03-20"), amount_pence: 1399 });
    await saveRule(u.client, edit(ruleId, cat, { amountPence: 1299 }));
    const item = (await loadRecurringView(u.client, TODAY)).rules[0];
    expect(amountOn(item.prices, at("2027-04-20"))).toBe(1299);
  });

  it("moving the schedule drops skips on or after the new start", async () => {
    const { u, cat, ruleId } = await withRule();
    await skipDate(u.client, ruleId, at("2027-01-20"));
    await saveRule(u.client, edit(ruleId, cat, { nextDate: at("2026-12-22") }));
    expect((await u.client.from("recurring_rules").select("skipped_dates").eq("id", ruleId).single()).data!.skipped_dates).toEqual([]);
  });

  it("adds what was already due before moving the schedule, and says so if the date picked was already added", async () => {
    const { u, cat, ruleId } = await withRule(at("2026-11-20"));
    // Nothing added yet: the 20 Nov payment is due but not in expenses.
    await saveRule(u.client, edit(ruleId, cat, { nextDate: at("2026-12-27") }));
    expect((await u.client.from("transactions").select("date").eq("recurring_rule_id", ruleId)).data).toEqual([{ date: at("2026-11-20") }]);

    const today = await withRule(TODAY);
    await generateDue(today.u.client, today.u.id, LONDON, noon(TODAY));
    await expect(saveRule(today.u.client, edit(today.ruleId, today.cat, { nextDate: TODAY, frequency: "weekly" }))).rejects.toBeInstanceOf(NextAlreadyAddedError);
  });
});

describe("Fix round 1: Undo only takes back what Yes made (E6y)", () => {
  it("refuses a payment that wasn't made from a suggestion", async () => {
    const { u, ruleId } = await withRule();
    await expect(undoMakeRecurring(u.client, ruleId)).rejects.toBeInstanceOf(RecurringChangedError);
    expect((await u.client.from("recurring_rules").select("id")).data).toHaveLength(1);
  });
});

describe("Fix round 2: today as the next payment, and Yes marked in one go", () => {
  it("today can be the next payment when nothing was added today, and it is added on the day", async () => {
    // Paid on 20 Nov; the catch-up moves "added up to" to today, though nothing was added today.
    const { u, cat, ruleId } = await withRule(at("2026-11-20"));
    await saveRule(u.client, edit(ruleId, cat, { nextDate: TODAY, frequency: "weekly" }));
    expect((await ruleRow(u, ruleId))!.anchor_date).toBe(TODAY);
    await generateDue(u.client, u.id, LONDON, noon(TODAY));
    expect((await u.client.from("transactions").select("date").eq("recurring_rule_id", ruleId).order("date")).data).toEqual([{ date: at("2026-11-20") }, { date: TODAY }]);
  });

  it("the database also takes today when nothing was added today", async () => {
    const { u, cat, ruleId } = await withRule(at("2026-11-20"));
    await generateDue(u.client, u.id, LONDON, noon(TODAY));
    const { error } = await u.client.rpc("save_recurring_rule", {
      p_rule_id: ruleId, p_today: TODAY, p_name: "Netflix", p_category_id: cat, p_frequency: "weekly",
      p_next_date: TODAY, p_amount_pence: 1099, p_reschedule: true,
    });
    expect(error).toBeNull();
  });

  it("refuses a next payment on or before the last payment added", async () => {
    const t = await withRule(TODAY);
    await generateDue(t.u.client, t.u.id, LONDON, noon(TODAY));
    await expect(saveRule(t.u.client, edit(t.ruleId, t.cat, { nextDate: TODAY, frequency: "weekly" }))).rejects.toBeInstanceOf(NextAlreadyAddedError);
    const { error } = await t.u.client.rpc("save_recurring_rule", {
      p_rule_id: t.ruleId, p_today: TODAY, p_name: "Netflix", p_category_id: t.cat, p_frequency: "weekly",
      p_next_date: TODAY, p_amount_pence: 1099, p_reschedule: true,
    });
    expect(error?.code).toBe("22023");
  });

  it("create_recurring_rule marks a payment made from a suggestion itself, so its Undo works", async () => {
    const { u, cat } = await netflix();
    const ruleId = await createRule(u.client, { name: "Netflix", categoryId: cat, fundId: null, frequency: "monthly", anchorDate: at("2026-12-20"), amountPence: 1099, madeFromSuggestion: true });
    expect((await u.client.from("recurring_rules").select("made_from_suggestion").eq("id", ruleId).single()).data).toEqual({ made_from_suggestion: true });
    await undoMakeRecurring(u.client, ruleId);
  });
});
