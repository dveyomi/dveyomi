import { afterEach, describe, expect, it } from "vitest";
import { admin, createSignedInUser, deleteUser, type TestUser } from "@/db/testClients";
import { datesFrom } from "@/db/testDates";
import { addDays } from "@/lib/calc";
import { createCategory } from "./category";
import { generateDue } from "./recurring";
import { createTransaction, loadTransaction, saveExpense, setExpenseRepeat, NotRepeatableError, TransactionNotFoundError } from "./transactions";

// Repeat on a saved expense (B10, B10q; David, 21 Dec). Dates are written around 22 Dec 2026 and moved to
// the real today, because set_expense_repeat refuses a today more than a day away.
const at = datesFrom("2026-12-22");
const TODAY = at("2026-12-22");
const noon = (d: string) => new Date(`${d}T12:00:00Z`);
const LONDON = "Europe/London";

const users: TestUser[] = [];
afterEach(async () => {
  await Promise.all(users.splice(0).map((u) => deleteUser(u)));
});

async function signIn(): Promise<TestUser> {
  const u = await createSignedInUser("expense-repeat");
  users.push(u);
  return u;
}

/** A Spotify expense of £11.99 paid by hand on `date`. */
async function spotify(date = at("2026-12-13")) {
  const u = await signIn();
  const cat = await createCategory(u.client, { name: "Subscription", kind: "want" });
  const id = await createTransaction(u.client, { name: "Spotify", amountPence: 1199, date, categoryId: cat });
  return { u, cat, id };
}

async function rules(u: TestUser) {
  const { data, error } = await u.client
    .from("recurring_rules")
    .select("id, name, frequency, anchor_date, end_date, generated_through, category_id, recurring_prices(effective_from, amount_pence)");
  if (error) throw error;
  return data;
}

function must<T extends { error: unknown }>(r: T): T {
  if (r.error) throw r.error;
  return r;
}

async function ruleRow(u: TestUser, id: string) {
  const { data, error } = await u.client.from("recurring_rules").select("skipped_dates, paused_until").eq("id", id).single();
  if (error) throw error;
  return data;
}

async function payments(u: TestUser) {
  const { data, error } = await u.client.from("transactions").select("id, date, amount_pence, recurring_rule_id, source").order("date").order("id");
  if (error) throw error;
  return data;
}

describe("setting Repeat on a saved expense", () => {
  it("makes a recurring payment from it, with the expense as its first payment", async () => {
    const { u, cat, id } = await spotify();
    await setExpenseRepeat(u.client, id, "monthly", TODAY);
    const [rule] = await rules(u);
    expect(rule).toMatchObject({
      name: "Spotify",
      frequency: "monthly",
      anchor_date: at("2026-12-13"),
      end_date: null,
      generated_through: at("2026-12-13"),
      category_id: cat,
      recurring_prices: [{ effective_from: at("2026-12-13"), amount_pence: 1199 }],
    });
    const [txn] = await payments(u);
    expect(txn).toMatchObject({ id, recurring_rule_id: rule.id, source: "manual" });
    expect((await loadTransaction(u.client, id))?.repeat).toBe("monthly");
  });

  it("the app then adds the next payment on its due day, and not this one again", async () => {
    const { u, id } = await spotify();
    await setExpenseRepeat(u.client, id, "weekly", TODAY);
    // A week after 13 Dec is 20 Dec: generating to then adds that one only.
    expect(await generateDue(u.client, u.id, LONDON, noon(addDays(at("2026-12-13"), 7)))).toBe(1);
    expect((await payments(u)).map((t) => t.date)).toEqual([at("2026-12-13"), addDays(at("2026-12-13"), 7)]);
  });

  it("an expense saved with its edit, then Repeat: the rule takes the saved name, amount and category", async () => {
    const { u, id } = await spotify();
    const other = await createCategory(u.client, { name: "Fun", kind: "want" });
    await saveExpense(u.client, id, { name: "Spotify Duo", amountPence: 1499, date: at("2026-12-13"), category: { id: other }, fundId: null, accountLabel: "", notes: "" });
    await setExpenseRepeat(u.client, id, "monthly", TODAY);
    const [rule] = await rules(u);
    expect(rule).toMatchObject({ name: "Spotify Duo", category_id: other, recurring_prices: [{ amount_pence: 1499 }] });
  });

  it("refuses a cash expense (a recurring payment is paid by card)", async () => {
    const { u, id } = await spotify();
    await admin.from("transactions").update({ paid_with: "cash", cash_currency: "TWD", cash_amount: 400 }).eq("id", id);
    await expect(setExpenseRepeat(u.client, id, "monthly", TODAY)).rejects.toBeInstanceOf(NotRepeatableError);
    expect(await rules(u)).toEqual([]);
  });

  it("refuses another user's expense", async () => {
    const mine = await spotify();
    const theirs = await spotify();
    await expect(setExpenseRepeat(mine.u.client, theirs.id, "monthly", TODAY)).rejects.toBeInstanceOf(TransactionNotFoundError);
    expect(await rules(theirs.u)).toEqual([]);
  });

  it("refuses a today more than a day from the database's", async () => {
    const { u, id } = await spotify();
    const { error } = await u.client.rpc("set_expense_repeat", { p_id: id, p_repeat: "monthly", p_today: addDays(TODAY, -3) });
    expect(error?.code).toBe("22023");
  });
});

describe("changing Repeat on a saved payment", () => {
  it("starts the schedule again from this payment at the new frequency", async () => {
    const { u, id } = await spotify();
    await setExpenseRepeat(u.client, id, "monthly", TODAY);
    const [before] = await rules(u);
    await setExpenseRepeat(u.client, id, "weekly", TODAY);
    const [rule] = await rules(u);
    expect(rule).toMatchObject({ id: before.id, frequency: "weekly", anchor_date: at("2026-12-13"), end_date: null });
    expect(await generateDue(u.client, u.id, LONDON, noon(addDays(at("2026-12-13"), 7)))).toBe(1);
    expect((await loadTransaction(u.client, id))?.repeat).toBe("weekly");
  });

  it("the same frequency changes nothing", async () => {
    const { u, id } = await spotify();
    await setExpenseRepeat(u.client, id, "monthly", TODAY);
    const before = await rules(u);
    await setExpenseRepeat(u.client, id, "monthly", TODAY);
    expect(await rules(u)).toEqual(before);
  });

  it("works on a payment the app added (B10q), keeping the payments already added", async () => {
    const { u, id } = await spotify(at("2026-11-13"));
    await setExpenseRepeat(u.client, id, "monthly", TODAY);
    await generateDue(u.client, u.id, LONDON, noon(at("2026-12-13")));
    const added = (await payments(u)).find((t) => t.source === "recurring")!;
    expect(added.date).toBe(at("2026-12-13"));
    await setExpenseRepeat(u.client, added.id, "fortnightly", TODAY);
    const [rule] = await rules(u);
    expect(rule).toMatchObject({ frequency: "fortnightly", anchor_date: at("2026-12-13") });
    expect(await payments(u)).toHaveLength(2);
    // None is added again up to the last day already generated.
    expect(await generateDue(u.client, u.id, LONDON, noon(at("2026-12-13")))).toBe(0);
    expect(await payments(u)).toHaveLength(2);
  });

  it("keeps the skips before the new start and drops those from it on", async () => {
    const { u, id } = await spotify(at("2026-11-13"));
    await setExpenseRepeat(u.client, id, "monthly", TODAY);
    const [rule] = await rules(u);
    must(await u.client.from("recurring_rules").update({ skipped_dates: [at("2026-11-06"), at("2026-12-13")] }).eq("id", rule.id));
    await setExpenseRepeat(u.client, id, "weekly", TODAY);
    expect((await ruleRow(u, rule.id)).skipped_dates).toEqual([at("2026-11-06")]);
  });

  it("clears a pause", async () => {
    const { u, id } = await spotify();
    await setExpenseRepeat(u.client, id, "monthly", TODAY);
    const [rule] = await rules(u);
    must(await u.client.from("recurring_rules").update({ paused_until: addDays(TODAY, 30) }).eq("id", rule.id));
    await setExpenseRepeat(u.client, id, "weekly", TODAY);
    expect((await ruleRow(u, rule.id)).paused_until).toBeNull();
  });

  it("on a payment earlier than every price, adds a price from it at its amount", async () => {
    const { u, cat, id } = await spotify();
    await setExpenseRepeat(u.client, id, "monthly", TODAY);
    const [rule] = await rules(u);
    const earlier = await createTransaction(u.client, { name: "Spotify", amountPence: 999, date: at("2026-11-13"), categoryId: cat });
    must(await u.client.from("transactions").update({ recurring_rule_id: rule.id }).eq("id", earlier));
    await setExpenseRepeat(u.client, earlier, "weekly", TODAY);
    const [after] = await rules(u);
    expect(after.anchor_date).toBe(at("2026-11-13"));
    expect([...after.recurring_prices].sort((a, b) => a.effective_from.localeCompare(b.effective_from))).toEqual([
      { effective_from: at("2026-11-13"), amount_pence: 999 },
      { effective_from: at("2026-12-13"), amount_pence: 1199 },
    ]);
  });
});

describe("removing Repeat from a saved payment", () => {
  it("stops the recurring payment as of today, like deleting one (0028): nothing is added from today on", async () => {
    const { u, id } = await spotify(addDays(TODAY, -2));
    await setExpenseRepeat(u.client, id, "weekly", TODAY);
    await setExpenseRepeat(u.client, id, null, TODAY);
    const [rule] = await rules(u);
    expect(rule.end_date).toBe(addDays(TODAY, -1));
    expect(await generateDue(u.client, u.id, LONDON, noon(addDays(TODAY, 21)))).toBe(0);
    expect(await payments(u)).toHaveLength(1);
    expect((await loadTransaction(u.client, id))?.repeat).toBeNull();
  });

  it("a payment due before today and not yet added was paid, so it is still added (as deleting one does)", async () => {
    const { u, id } = await spotify(addDays(TODAY, -9));
    await setExpenseRepeat(u.client, id, "weekly", TODAY);
    await setExpenseRepeat(u.client, id, null, TODAY);
    expect((await rules(u))[0].end_date).toBe(addDays(TODAY, -1));
    expect(await generateDue(u.client, u.id, LONDON, noon(addDays(TODAY, 21)))).toBe(1);
    expect((await payments(u)).map((t) => t.date)).toEqual([addDays(TODAY, -9), addDays(TODAY, -2)]);
  });

  it("ends after the last payment added and yesterday, not before them", async () => {
    const { u, id } = await spotify(at("2026-11-13"));
    await setExpenseRepeat(u.client, id, "monthly", TODAY);
    await generateDue(u.client, u.id, LONDON, noon(at("2026-12-14")));
    await setExpenseRepeat(u.client, id, null, TODAY);
    const [rule] = await rules(u);
    // The later of the last day generated and yesterday.
    expect(rule.end_date).toBe(addDays(TODAY, -1));
    expect(await payments(u)).toHaveLength(2);
  });

  it("then setting it again starts it once more from this payment", async () => {
    const { u, id } = await spotify();
    await setExpenseRepeat(u.client, id, "monthly", TODAY);
    await setExpenseRepeat(u.client, id, null, TODAY);
    await setExpenseRepeat(u.client, id, "monthly", TODAY);
    const all = await rules(u);
    expect(all).toHaveLength(1);
    expect(all[0]).toMatchObject({ end_date: null, frequency: "monthly", anchor_date: at("2026-12-13") });
  });

  it("on an expense that doesn't repeat, changes nothing", async () => {
    const { u, id } = await spotify();
    await setExpenseRepeat(u.client, id, null, TODAY);
    expect(await rules(u)).toEqual([]);
    expect((await payments(u))[0].recurring_rule_id).toBeNull();
  });
});
