import { debtLeft, debtPercent, type IsoDate } from "@/lib/calc";
import type { DebtInput } from "@/lib/validation/debts";
import { allRows } from "./paging";
import type { Db } from "./types";

/** One payment towards a debt: an expense linked to it. */
export type DebtPayment = {
  id: string;
  name: string;
  date: IsoDate;
  amountPence: number;
  /** The fund it was paid from, or null when it came out of the budget (G3's "from your budget"). */
  fromFund: string | null;
};

export type DebtView = {
  id: string;
  name: string;
  icon: string | null;
  /** A palette slot "1".."8", or null to take the next free one. */
  colour: string | null;
  owedPence: number;
  /** What the linked expenses paid (refunds count against it). */
  paidPence: number;
  /** owed − paid, never below zero. */
  leftPence: number;
  /** Share paid, 0 to 100. */
  percent: number;
  payBy: IsoDate | null;
  monthlyPence: number | null;
  /** Newest first. */
  payments: DebtPayment[];
  /** Recurring payments linked to it. */
  ruleIds: string[];
  /** The same, with their names (G3's Recurring payment row). */
  rules: { id: string; name: string }[];
};

/** Debts still being paid, and those with nothing left (Paid off). */
export type DebtsView = { debts: DebtView[]; cleared: DebtView[] };

export class DebtNotFoundError extends Error {
  constructor() {
    super("That debt wasn't found. Reload the page and try again.");
    this.name = "DebtNotFoundError";
  }
}

/** Debt names are unique, ignoring case. */
export class DebtNameTakenError extends Error {
  constructor(readonly takenName?: string) {
    super(takenName ? `You already have a debt called ${takenName}.` : "You already have a debt with that name.");
    this.name = "DebtNameTakenError";
  }
}

const isUniqueViolation = (e: { code?: string } | null) => e?.code === "23505";

/** Every debt with its linked payments, sorted by name; those with nothing left go to `cleared`. */
export async function loadDebts(supabase: Db): Promise<DebtsView> {
  const [debtsRes, payments, rulesRes] = await Promise.all([
    supabase.from("debts").select("id, name, icon, colour, owed_pence, pay_by, monthly_pence").order("name"),
    allRows((count) =>
      supabase
        .from("transactions")
        .select("id, name, date, amount_pence, debt_id, funds(name)", count)
        .not("debt_id", "is", null)
        .order("date", { ascending: false })
        .order("id"),
    ),
    supabase.from("recurring_rules").select("id, name, debt_id").not("debt_id", "is", null).order("name"),
  ]);
  if (debtsRes.error) throw debtsRes.error;
  if (rulesRes.error) throw rulesRes.error;
  const views = debtsRes.data.map((d): DebtView => {
    const mine = payments.filter((p) => p.debt_id === d.id);
    const paid = mine.reduce((sum, p) => sum + p.amount_pence, 0);
    return {
      id: d.id,
      name: d.name,
      icon: d.icon,
      colour: d.colour,
      owedPence: d.owed_pence,
      paidPence: paid,
      leftPence: debtLeft(d.owed_pence, paid),
      percent: debtPercent(d.owed_pence, paid),
      payBy: d.pay_by as IsoDate | null,
      monthlyPence: d.monthly_pence,
      payments: mine.map((p) => ({ id: p.id, name: p.name, date: p.date as IsoDate, amountPence: p.amount_pence, fromFund: p.funds?.name ?? null })),
      ruleIds: rulesRes.data.filter((r) => r.debt_id === d.id).map((r) => r.id),
      rules: rulesRes.data.filter((r) => r.debt_id === d.id).map((r) => ({ id: r.id, name: r.name })),
    };
  });
  return { debts: views.filter((d) => d.leftPence > 0), cleared: views.filter((d) => d.leftPence === 0) };
}

const row = (input: DebtInput) => ({
  name: input.name,
  owed_pence: input.owedPence,
  pay_by: input.payBy,
  monthly_pence: input.monthlyPence,
  icon: input.icon,
  colour: input.colour,
});

export async function createDebt(supabase: Db, input: DebtInput): Promise<string> {
  const { data, error } = await supabase.from("debts").insert(row(input)).select("id").single();
  if (isUniqueViolation(error)) throw new DebtNameTakenError(input.name);
  if (error) throw error;
  return data.id;
}

/** Saves a debt's details. What it owed is kept; Adjust balance changes that. */
export async function updateDebt(supabase: Db, id: string, input: DebtInput): Promise<void> {
  const { owed_pence: _owed, ...details } = row(input);
  const { data, error } = await supabase.from("debts").update(details).eq("id", id).select("id");
  if (isUniqueViolation(error)) throw new DebtNameTakenError(input.name);
  if (error) throw error;
  if (data.length === 0) throw new DebtNotFoundError();
}

/** Deletes a debt; its payments stay as plain expenses. */
export async function deleteDebt(supabase: Db, id: string): Promise<void> {
  const { data, error } = await supabase.from("debts").delete().eq("id", id).select("id");
  if (error) throw error;
  if (data.length === 0) throw new DebtNotFoundError();
}

/** Adjust balance: sets what is left to pay now, keeping every payment (owed = paid + left). */
export async function adjustDebt(supabase: Db, id: string, leftPence: number): Promise<void> {
  const { data: paid, error: paidError } = await supabase.from("transactions").select("amount_pence").eq("debt_id", id);
  if (paidError) throw paidError;
  const owed = Math.max(1, paid.reduce((sum, p) => sum + p.amount_pence, 0) + leftPence);
  const { data, error } = await supabase.from("debts").update({ owed_pence: owed }).eq("id", id).select("id");
  if (error) throw error;
  if (data.length === 0) throw new DebtNotFoundError();
}

/** Links an expense to a debt (null unlinks it). */
export async function linkExpenseToDebt(supabase: Db, txnId: string, debtId: string | null): Promise<void> {
  const { error } = await supabase.from("transactions").update({ debt_id: debtId }).eq("id", txnId);
  if (error?.code === "23503") throw new DebtNotFoundError();
  if (error) throw error;
}

/** Links a recurring payment to a debt (null unlinks it); the instalments it adds from now on carry it. */
export async function linkRuleToDebt(supabase: Db, ruleId: string, debtId: string | null): Promise<void> {
  const { error } = await supabase.from("recurring_rules").update({ debt_id: debtId }).eq("id", ruleId);
  if (error?.code === "23503") throw new DebtNotFoundError();
  if (error) throw error;
}

/** G5's Recurring payment: links `ruleId` to the debt and unlinks any other; null unlinks them all. */
export async function setDebtRule(supabase: Db, debtId: string, ruleId: string | null): Promise<void> {
  // One step (set_debt_rule, 0042): a link that fails leaves the one before.
  const { error } = await supabase.rpc("set_debt_rule", { p_debt_id: debtId, ...(ruleId ? { p_rule_id: ruleId } : {}) });
  if (error?.code === "PT404") throw new DebtNotFoundError();
  if (error) throw error;
}

/**
 * The Which debt? choices: debts still being paid, plus, when editing an expense linked to a
 * debt, that debt even if paid off, with this expense's own amount added back to what is left.
 */
export function debtOptions(view: DebtsView, editing?: { debtId: string | null; amountPence: number }): { id: string; name: string; leftPence: number }[] {
  const linked = editing?.debtId ?? null;
  return [...view.debts, ...view.cleared.filter((d) => d.id === linked)].map((d) => ({
    id: d.id,
    name: d.name,
    leftPence: d.id === linked && editing ? debtLeft(d.owedPence, d.paidPence - editing.amountPence) : d.leftPence,
  }));
}
