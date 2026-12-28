import { afterEach, describe, expect, it } from "vitest";
import { createSignedInUser, deleteUser, type TestUser } from "@/db/testClients";
import { adjustDebt, createDebt, deleteDebt, DebtNameTakenError, DebtNotFoundError, linkExpenseToDebt, linkRuleToDebt, loadDebts, setDebtRule, updateDebt } from "./debts";
import { createRule, generateDue } from "./recurring";

const users: TestUser[] = [];
afterEach(async () => {
  await Promise.all(users.splice(0).map((u) => deleteUser(u)));
});

async function signIn(): Promise<TestUser> {
  const u = await createSignedInUser("debts");
  users.push(u);
  return u;
}

async function category(u: TestUser, name = "Debts"): Promise<string> {
  const { data, error } = await u.client.from("categories").insert({ name, kind: "need" }).select("id").single();
  if (error) throw error;
  return data.id;
}

async function expense(u: TestUser, categoryId: string, amount: number, debtId: string | null = null, date = "2026-11-24") {
  const { data, error } = await u.client
    .from("transactions")
    .insert({ name: "Clearpay", amount_pence: amount, date, category_id: categoryId, debt_id: debtId })
    .select("id")
    .single();
  if (error) throw error;
  return data.id;
}

const clearpay = { name: "Clearpay · Zara", owedPence: 24000, payBy: "2027-01-05", monthlyPence: null, icon: null, colour: "4" };

describe("debts", () => {
  it("lists a new debt with nothing paid yet", async () => {
    const u = await signIn();
    const id = await createDebt(u.client, clearpay);
    const view = await loadDebts(u.client);
    expect(view.cleared).toEqual([]);
    expect(view.debts).toMatchObject([{ id, name: "Clearpay · Zara", owedPence: 24000, paidPence: 0, leftPence: 24000, payBy: "2027-01-05", colour: "4" }]);
  });

  it("a £40 expense linked to the debt lowers left to pay by £40, once", async () => {
    const u = await signIn();
    const debts = await category(u);
    const id = await createDebt(u.client, clearpay);
    await expense(u, debts, 4000, id);
    await expense(u, debts, 999); // not linked
    const [d] = (await loadDebts(u.client)).debts;
    expect(d).toMatchObject({ paidPence: 4000, leftPence: 20000 });
    expect(d.payments).toEqual([expect.objectContaining({ name: "Clearpay", amountPence: 4000, date: "2026-11-24" })]);
  });

  it("moves a debt to Paid off once nothing is left, and never shows less than £0", async () => {
    const u = await signIn();
    const debts = await category(u);
    const id = await createDebt(u.client, { ...clearpay, owedPence: 5000 });
    await expense(u, debts, 6000, id);
    const view = await loadDebts(u.client);
    expect(view.debts).toEqual([]);
    expect(view.cleared).toMatchObject([{ id, leftPence: 0, paidPence: 6000 }]);
  });

  it("links and unlinks an expense", async () => {
    const u = await signIn();
    const debts = await category(u);
    const id = await createDebt(u.client, clearpay);
    const txn = await expense(u, debts, 4000);
    await linkExpenseToDebt(u.client, txn, id);
    expect((await loadDebts(u.client)).debts[0].leftPence).toBe(20000);
    await linkExpenseToDebt(u.client, txn, null);
    expect((await loadDebts(u.client)).debts[0].leftPence).toBe(24000);
  });

  it("deleting a debt keeps its payments as plain expenses", async () => {
    const u = await signIn();
    const debts = await category(u);
    const id = await createDebt(u.client, clearpay);
    const txn = await expense(u, debts, 4000, id);
    await deleteDebt(u.client, id);
    const { data } = await u.client.from("transactions").select("id, debt_id").eq("id", txn).single();
    expect(data).toEqual({ id: txn, debt_id: null });
    await expect(deleteDebt(u.client, id)).rejects.toBeInstanceOf(DebtNotFoundError);
  });

  it("refuses another user's debt and keeps names unique", async () => {
    const a = await signIn();
    const b = await signIn();
    const id = await createDebt(a.client, clearpay);
    const cat = await category(b);
    await expect(expense(b, cat, 4000, id)).rejects.toBeTruthy();
    expect((await loadDebts(b.client)).debts).toEqual([]);
    await expect(createDebt(a.client, { ...clearpay, name: "clearpay · zara" })).rejects.toBeInstanceOf(DebtNameTakenError);
  });

  it("Adjust balance sets what is left to pay; editing keeps payments", async () => {
    const u = await signIn();
    const debts = await category(u);
    const id = await createDebt(u.client, clearpay);
    await expense(u, debts, 4000, id);
    await adjustDebt(u.client, id, 15000);
    expect((await loadDebts(u.client)).debts[0]).toMatchObject({ owedPence: 19000, leftPence: 15000 });
    await updateDebt(u.client, id, { ...clearpay, name: "Clearpay", monthlyPence: 4000, payBy: null });
    expect((await loadDebts(u.client)).debts[0]).toMatchObject({ name: "Clearpay", owedPence: 19000, monthlyPence: 4000, payBy: null, leftPence: 15000 });
  });

  it("each instalment a linked recurring payment adds brings the debt down", async () => {
    const u = await signIn();
    const debts = await category(u);
    const id = await createDebt(u.client, clearpay);
    const ruleId = await createRule(u.client, { name: "Clearpay", categoryId: debts, fundId: null, frequency: "monthly", anchorDate: "2026-11-05", amountPence: 6000 });
    await linkRuleToDebt(u.client, ruleId, id);
    await generateDue(u.client, u.id, "Europe/London", new Date("2026-12-10T12:00:00Z"));
    const [d] = (await loadDebts(u.client)).debts;
    expect(d).toMatchObject({ paidPence: 12000, leftPence: 12000, ruleIds: [ruleId] });
  });

  it("G5's Recurring payment: picking one links it and unlinks the one before; None unlinks it; G3 names it", async () => {
    const u = await signIn();
    const debts = await category(u);
    const id = await createDebt(u.client, clearpay);
    const rule = (name: string) => createRule(u.client, { name, categoryId: debts, fundId: null, frequency: "monthly", anchorDate: "2027-01-05", amountPence: 6000 });
    const [a, b] = [await rule("Barclaycard"), await rule("Clearpay")];
    await setDebtRule(u.client, id, a);
    expect((await loadDebts(u.client)).debts[0].rules).toEqual([{ id: a, name: "Barclaycard" }]);
    await setDebtRule(u.client, id, b);
    expect((await loadDebts(u.client)).debts[0].rules).toEqual([{ id: b, name: "Clearpay" }]);
    await setDebtRule(u.client, id, null);
    expect((await loadDebts(u.client)).debts[0].ruleIds).toEqual([]);
  });

  it("G5's Recurring payment changes in one step: a link that fails keeps the one before", async () => {
    const u = await signIn();
    const debts = await category(u);
    const id = await createDebt(u.client, clearpay);
    const a = await createRule(u.client, { name: "Barclaycard", categoryId: debts, fundId: null, frequency: "monthly", anchorDate: "2027-01-05", amountPence: 6000 });
    await setDebtRule(u.client, id, a);
    await expect(setDebtRule(u.client, id, "00000000-0000-4000-8000-000000000000")).rejects.toThrow();
    expect((await loadDebts(u.client)).debts[0].ruleIds).toEqual([a]);
  });

  it("says which payments came from a fund", async () => {
    const u = await signIn();
    const debts = await category(u);
    const id = await createDebt(u.client, clearpay);
    const { data: fund, error } = await u.client.from("funds").insert({ name: "Emergency", opening_pence: 0 }).select("id").single();
    if (error) throw error;
    await expense(u, debts, 4000, id);
    const { error: e2 } = await u.client.from("transactions").insert({ name: "From fund", amount_pence: 1000, date: "2026-11-25", category_id: debts, debt_id: id, fund_id: fund.id });
    if (e2) throw e2;
    const [d] = (await loadDebts(u.client)).debts;
    expect(d.payments.map((p) => p.fromFund)).toEqual(["Emergency", null]);
  });
});
