import { afterEach, describe, expect, it } from "vitest";
import { admin, createSignedInUser, deleteUser, type TestUser } from "@/db/testClients";
import { datesFrom } from "@/db/testDates";
import { addDays } from "@/lib/calc";
import { createCategory } from "./category";
import { createRule, generateDue, loadUpcoming } from "./recurring";
import { countAsPayment, createTransaction, PaymentNotMatchedError } from "./transactions";

// A manual Netflix counts as the recurring payment (C2n, R133; Review focus 4): never added again by the
// recurring job, even two days off. Dates are moved to the real today: loadUpcoming and the job read it.
const at = datesFrom("2026-12-13");
const TODAY = at("2026-12-13");
const noon = (d: string) => new Date(`${d}T12:00:00Z`);
const LONDON = "Europe/London";

const users: TestUser[] = [];
afterEach(async () => {
  await Promise.all(users.splice(0).map((u) => deleteUser(u)));
});

/** Netflix £10.99 every two weeks, its last payment 12 days ago and the next two days on. */
async function netflix() {
  const u = await createSignedInUser("counts-as-payment");
  users.push(u);
  const cat = await createCategory(u.client, { name: "Subscription", kind: "want" });
  const ruleId = await createRule(u.client, {
    name: "Netflix",
    categoryId: cat,
    fundId: null,
    frequency: "fortnightly",
    anchorDate: addDays(TODAY, -12),
    amountPence: 1099,
  });
  // The app has added the payments due so far.
  await generateDue(u.client, u.id, LONDON, noon(TODAY));
  const due = addDays(TODAY, 2);
  return { u, cat, ruleId, due };
}

const rule = async (u: TestUser, id: string) =>
  (await u.client.from("recurring_rules").select("skipped_dates, generated_through").eq("id", id).single()).data!;

describe("a manual expense saved as the recurring payment it matches (C2n)", () => {
  it("is linked to the payment, which leaves Coming up and is never added by the job", async () => {
    const { u, cat, ruleId, due } = await netflix();
    const before = (await loadUpcoming(u.client, TODAY)).due.filter((d) => d.ruleId === ruleId).map((d) => d.date);
    expect(before).toContain(due);

    const id = await createTransaction(u.client, { name: "Netflix", amountPence: 1099, date: TODAY, categoryId: cat });
    await countAsPayment(u.client, id, ruleId, due);

    const txn = (await u.client.from("transactions").select("recurring_rule_id, source").eq("id", id).single()).data!;
    expect(txn).toEqual({ recurring_rule_id: ruleId, source: "manual" });
    expect((await rule(u, ruleId)).skipped_dates).toContain(due);
    expect((await loadUpcoming(u.client, TODAY)).due.filter((d) => d.ruleId === ruleId).map((d) => d.date)).not.toContain(due);

    const added = await generateDue(u.client, u.id, LONDON, noon(addDays(due, 1)));
    expect(added).toBe(0);
    const netflixes = (await u.client.from("transactions").select("date").eq("name", "Netflix").gte("date", TODAY)).data!;
    expect(netflixes).toEqual([{ date: TODAY }]);
  });

  it("matches a name with tabs and non-breaking spaces, as the form does (matchingPayment)", async () => {
    const { u, cat, ruleId, due } = await netflix();
    const id = await createTransaction(u.client, { name: "\tNetflix\u00a0", amountPence: 1099, date: TODAY, categoryId: cat });
    await countAsPayment(u.client, id, ruleId, due);
    expect((await rule(u, ruleId)).skipped_dates).toContain(due);
  });

  it("two days off the other way, and at a price within 10%", async () => {
    const { u, cat, ruleId, due } = await netflix();
    const id = await createTransaction(u.client, { name: "netflix", amountPence: 1150, date: addDays(due, 2), categoryId: cat });
    await countAsPayment(u.client, id, ruleId, due);
    expect(await generateDue(u.client, u.id, LONDON, noon(addDays(due, 3)))).toBe(0);
  });

  it("refuses three days off, another name, an amount 10% out, or a payment already added", async () => {
    const { u, cat, ruleId, due } = await netflix();
    const make = (name: string, amountPence: number, date: string) => createTransaction(u.client, { name, amountPence, date, categoryId: cat });
    await expect(countAsPayment(u.client, await make("Netflix", 1099, addDays(due, -3)), ruleId, due)).rejects.toBeInstanceOf(PaymentNotMatchedError);
    await expect(countAsPayment(u.client, await make("Disney+", 1099, TODAY), ruleId, due)).rejects.toBeInstanceOf(PaymentNotMatchedError);
    await expect(countAsPayment(u.client, await make("Netflix", 1250, TODAY), ruleId, due)).rejects.toBeInstanceOf(PaymentNotMatchedError);
    // The one due 12 days ago is already an expense.
    const past = addDays(TODAY, -12);
    await expect(countAsPayment(u.client, await make("Netflix", 1099, addDays(past, 1)), ruleId, past)).rejects.toBeInstanceOf(PaymentNotMatchedError);
    expect((await rule(u, ruleId)).skipped_dates).toEqual([]);
  });

  it("refuses an expense that is already a recurring payment, so one payment can't take two", async () => {
    const { u, cat, ruleId, due } = await netflix();
    const id = await createTransaction(u.client, { name: "Netflix", amountPence: 1099, date: TODAY, categoryId: cat });
    await countAsPayment(u.client, id, ruleId, due);
    await expect(countAsPayment(u.client, id, ruleId, due)).rejects.toBeInstanceOf(PaymentNotMatchedError);
  });

  it("can't link another user's expense or payment", async () => {
    const mine = await netflix();
    const theirs = await netflix();
    const id = await createTransaction(mine.u.client, { name: "Netflix", amountPence: 1099, date: TODAY, categoryId: mine.cat });
    await expect(countAsPayment(mine.u.client, id, theirs.ruleId, theirs.due)).rejects.toBeInstanceOf(PaymentNotMatchedError);
    expect((await rule(theirs.u, theirs.ruleId)).skipped_dates).toEqual([]);
  });

  it("refuses a caller who isn't signed in", async () => {
    const { error } = await admin.rpc("count_as_recurring_payment", {
      p_transaction_id: "00000000-0000-4000-8000-000000000000",
      p_rule_id: "00000000-0000-4000-8000-000000000000",
      p_due_date: TODAY,
    });
    expect(error?.code).toBe("42501");
  });
});
