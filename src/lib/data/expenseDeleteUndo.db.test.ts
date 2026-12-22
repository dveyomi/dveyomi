import { afterEach, describe, expect, it } from "vitest";
import { admin, createSignedInUser, deleteUser, type TestUser } from "@/db/testClients";
import { datesFrom } from "@/db/testDates";
import { createCategory } from "./category";
import { createTransaction, deleteExpense, ExpenseUndoRefusedError, saveExpense, TransactionNotFoundError, undoDeleteExpense } from "./transactions";

// Delete an expense, then Undo (B1d, R131): no "Are you sure?", and Undo puts it back exactly as it was.
const at = datesFrom("2026-12-22");

const users: TestUser[] = [];
afterEach(async () => {
  await Promise.all(users.splice(0).map((u) => deleteUser(u)));
});

async function signIn(): Promise<TestUser> {
  const u = await createSignedInUser("expense-undo");
  users.push(u);
  return u;
}

async function everything(u: TestUser) {
  const t = await u.client.from("transactions").select("*").order("id");
  const s = await u.client.from("cash_spends").select("*").order("withdrawal_id");
  const c = await u.client.from("trip_costs").select("id, transaction_id").order("id");
  return { txns: t.data, spends: s.data, costs: c.data };
}

describe("deleting an expense and Undo (B1d)", () => {
  it("Undo restores the expense with the same id and every field", async () => {
    const u = await signIn();
    const cat = await createCategory(u.client, { name: "Grocery", kind: "need" });
    await createTransaction(u.client, { name: "Waitrose", amountPence: 1250, date: at("2026-12-10"), categoryId: cat, notes: "Weekly shop" });
    const before = await everything(u);
    const id = before.txns![0].id as string;

    const deleted = await deleteExpense(u.client, id);
    expect((await everything(u)).txns).toEqual([]);
    expect(await undoDeleteExpense(u.client, deleted)).toBe(id);
    expect(await everything(u)).toEqual(before);
  });

  it("Undo gives a cash expense back its cash, from the same withdrawals", async () => {
    const u = await signIn();
    const cat = await createCategory(u.client, { name: "Eating out", kind: "want" });
    const { data: w } = await u.client
      .from("cash_withdrawals")
      .insert({ date: at("2026-12-05"), currency: "TWD", local_amount: 5000, home_amount: 12500 })
      .select("id")
      .single();
    const id = await saveExpense(u.client, null, {
      name: "Night market",
      amountPence: 0,
      date: at("2026-12-06"),
      category: { id: cat },
      fundId: null,
      accountLabel: "",
      notes: "",
      paidWith: "cash",
      cash: { currency: "TWD", amount: 400 },
    });
    const before = await everything(u);
    expect(before.spends).toHaveLength(1);
    expect(before.spends![0]).toMatchObject({ transaction_id: id, withdrawal_id: w!.id, local_amount: 400 });

    const deleted = await deleteExpense(u.client, id);
    expect((await everything(u)).spends).toEqual([]);
    await undoDeleteExpense(u.client, deleted);
    expect(await everything(u)).toEqual(before);
  });

  it("refuses when the cash it used has been spent since", async () => {
    const u = await signIn();
    const cat = await createCategory(u.client, { name: "Eating out", kind: "want" });
    await u.client.from("cash_withdrawals").insert({ date: at("2026-12-05"), currency: "TWD", local_amount: 500, home_amount: 1250 });
    const cash = (amount: number, name: string) =>
      saveExpense(u.client, null, {
        name,
        amountPence: 0,
        date: at("2026-12-06"),
        category: { id: cat },
        fundId: null,
        accountLabel: "",
        notes: "",
        paidWith: "cash",
        cash: { currency: "TWD", amount },
      });
    const id = await cash(400, "Night market");
    const deleted = await deleteExpense(u.client, id);
    await cash(300, "Bubble tea");
    await expect(undoDeleteExpense(u.client, deleted)).rejects.toBeInstanceOf(ExpenseUndoRefusedError);
    expect((await everything(u)).txns!.map((t) => t.name)).toEqual(["Bubble tea"]);
  });

  it("Undo links a paid trip cost to the expense again (R134)", async () => {
    const u = await signIn();
    const cat = await createCategory(u.client, { name: "Travel", kind: "want" });
    const { data: trip } = await u.client
      .from("trips")
      .insert({ name: "Japan", start_date: at("2027-01-10"), end_date: at("2027-01-20") })
      .select("id")
      .single();
    const id = await createTransaction(u.client, { name: "Flights", amountPence: 70000, date: at("2026-12-01"), categoryId: cat });
    await u.client.from("trip_costs").insert({ trip_id: trip!.id, name: "Flights", planned_pence: 70000, transaction_id: id });
    const before = await everything(u);

    const deleted = await deleteExpense(u.client, id);
    expect((await everything(u)).costs![0].transaction_id).toBeNull();
    await undoDeleteExpense(u.client, deleted);
    expect(await everything(u)).toEqual(before);
  });

  it("a second Undo is refused, and nothing is added twice", async () => {
    const u = await signIn();
    const cat = await createCategory(u.client, { name: "Grocery", kind: "need" });
    const id = await createTransaction(u.client, { name: "Waitrose", amountPence: 1250, date: at("2026-12-10"), categoryId: cat });
    const deleted = await deleteExpense(u.client, id);
    await undoDeleteExpense(u.client, deleted);
    await expect(undoDeleteExpense(u.client, deleted)).rejects.toBeInstanceOf(ExpenseUndoRefusedError);
    expect((await everything(u)).txns).toHaveLength(1);
  });

  it("can't delete another user's expense, nor restore an expense as someone else", async () => {
    const me = await signIn();
    const them = await signIn();
    const cat = await createCategory(them.client, { name: "Grocery", kind: "need" });
    const id = await createTransaction(them.client, { name: "Waitrose", amountPence: 1250, date: at("2026-12-10"), categoryId: cat });
    await expect(deleteExpense(me.client, id)).rejects.toBeInstanceOf(TransactionNotFoundError);

    const deleted = await deleteExpense(them.client, id);
    // My Undo of their snapshot would need their category: it is refused and adds nothing for them.
    await expect(undoDeleteExpense(me.client, deleted)).rejects.toBeInstanceOf(ExpenseUndoRefusedError);
    expect((await everything(them)).txns).toEqual([]);
    expect((await everything(me)).txns).toEqual([]);
  });

  it("refuses a caller who isn't signed in", async () => {
    const { error } = await admin.rpc("delete_expense", { p_id: "00000000-0000-4000-8000-000000000000" });
    expect(error?.code).toBe("42501");
  });
});
