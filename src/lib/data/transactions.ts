import { budgetPeriodContaining, fundBalance, nameKey, type Frequency, type FundMovement, type IsoDate } from "@/lib/calc";
import { allRows } from "./paging";
import { loadPayContext } from "./payday";
import { isId, type Kind } from "@/lib/validation/budgetEdit";
import type { ExpenseInput } from "@/lib/validation/expense";
import { isAutomatic } from "./automatic";
import { NameTakenError } from "./budgetEdit";
import { NotEnoughCashError } from "./cash";
import { laterPaymentAmounts, RecurringChangedError } from "./recurring";
import type { TripChoice } from "./trips";
import type { Json } from "@/db/database.types";
import type { Db } from "./types";

/** An expense's stored values, as the edit form starts from them. */
export type ExpenseRecord = {
  id: string;
  name: string;
  amountPence: number;
  date: IsoDate;
  categoryId: string;
  fundId: string | null;
  /** The debt this payment brings down (Which debt?), or null. */
  debtId: string | null;
  accountLabel: string | null;
  notes: string | null;
  /** Set when it is a payment of a recurring rule. */
  recurringRuleId: string | null;
  /** How often its recurring payment repeats while it runs (B10q "Every month"); null when it doesn't repeat. */
  repeat: Frequency | null;
  /** Added by its recurring rule on its due day (R38a): "Added automatically on its due day". */
  automatic: boolean;
  /** Its trip: automatic (by date), not in a trip, or added to a trip by hand. */
  trip: TripChoice;
  paidWith: "card" | "cash";
  /** Paid with cash: the local amount and currency. */
  cash: { currency: string; amount: number } | null;
  /** The withdrawals its cash came from, each part at that withdrawal's rate. */
  cashParts: { local: number; home: number; withdrawalLocal: number; withdrawalHome: number }[];
};

/** What the expense form offers: the user's categories and funds, by name. */
export type ExpenseOptions = {
  /** Each category's picked icon and colour (null: chosen from its name), for the Add form's pills. */
  categories: { id: string; name: string; kind: Kind; icon: string | null; colour: string | null }[];
  /** Each fund with what it holds now, so Paid from never offers an empty pot as the default. */
  funds: { id: string; name: string; balancePence: number }[];
};

/** A checked expense with an existing category. Text must already be trimmed and within the limits. */
export type TransactionInput = {
  name: string;
  amountPence: number;
  date: IsoDate;
  categoryId: string;
  fundId?: string | null;
  accountLabel?: string;
  notes?: string;
  /** Left out: a new expense is automatic and an edit keeps what it had. */
  trip?: TripChoice;
};

/** The category or fund isn't one of the user's (or no longer exists). */
export class MissingReferenceError extends Error {
  constructor() {
    super("That category, fund or trip no longer exists. Reload and try again.");
    this.name = "MissingReferenceError";
  }
}

/** The expense isn't one of the user's (or has been deleted). */
export class TransactionNotFoundError extends Error {
  constructor() {
    super("This expense no longer exists. It may have been deleted in another tab.");
    this.name = "TransactionNotFoundError";
  }
}

/** Undo of a delete that can't put the expense back: it is back already, its cash went, or what it pointed at has gone. */
export class ExpenseUndoRefusedError extends Error {
  constructor() {
    super("This expense can't be put back any more.");
    this.name = "ExpenseUndoRefusedError";
  }
}

/** A manual expense that isn't the recurring payment it was saved as (C2n): the match no longer holds. */
export class PaymentNotMatchedError extends Error {
  constructor() {
    super("This isn't that payment any more. Save it as its own expense.");
    this.name = "PaymentNotMatchedError";
  }
}

/** Repeat asked of an expense that can't repeat: one paid with cash. */
export class NotRepeatableError extends Error {
  constructor() {
    super("A cash expense can't repeat. Change it to card first.");
    this.name = "NotRepeatableError";
  }
}

/** A recurring payment moved onto a date its rule already has a payment on. */
export class DuplicateOccurrenceError extends Error {
  constructor() {
    super("There's already a payment for this on that date. Choose another date.");
    this.name = "DuplicateOccurrenceError";
  }
}

/** The (user, recurring rule, date) key: one payment per rule per date. */
const isDuplicateOccurrence = (e: { code?: string; message?: string } | null) =>
  e?.code === "23505" && (e.message ?? "").includes("transactions_user_rule_date_key");

/** A composite foreign key (category or fund, with user_id) found no row of the user's. */
const isForeignKeyViolation = (e: { code?: string } | null) => e?.code === "23503";

const columns = (input: TransactionInput) => ({
  name: input.name,
  amount_pence: input.amountPence,
  date: input.date,
  category_id: input.categoryId,
  fund_id: input.fundId ?? null,
  account_label: input.accountLabel ?? null,
  notes: input.notes ?? null,
  ...(input.trip === undefined ? {} : tripColumns(input.trip)),
});

/** The stored override for a Trip choice (see src/lib/data/trips.ts). */
const tripColumns = (trip: TripChoice) =>
  trip === "auto" ? { trip_override: false, trip_id: null } : { trip_override: true, trip_id: trip === "none" ? null : trip };

/** The user's categories and funds, by name, for the expense form. */
export async function loadExpenseOptions(supabase: Db): Promise<ExpenseOptions> {
  const [categories, funds, movements, paid] = await Promise.all([
    supabase.from("categories").select("id, name, kind, icon, colour").order("name"),
    supabase.from("funds").select("id, name, opening_pence").order("name"),
    allRows((count) => supabase.from("fund_movements").select("id, fund_id, date, kind, amount_pence", count).order("id")),
    allRows((count) =>
      supabase.from("transactions").select("id, amount_pence, date, category_id, fund_id", count).not("fund_id", "is", null).order("id"),
    ),
  ]);
  if (categories.error) throw categories.error;
  if (funds.error) throw funds.error;
  const movesOf = Map.groupBy(movements, (mv) => mv.fund_id);
  const paidOf = Map.groupBy(paid, (t) => t.fund_id!);
  return {
    categories: categories.data.map((c) => ({ id: c.id, name: c.name, kind: c.kind as Kind, icon: c.icon, colour: c.colour })),
    funds: funds.data.map((f) => ({
      id: f.id,
      name: f.name,
      balancePence: fundBalance(
        f.opening_pence,
        (movesOf.get(f.id) ?? []).map((mv) => ({ id: mv.id, date: mv.date, kind: mv.kind as FundMovement["kind"], amountPence: mv.amount_pence })),
        (paidOf.get(f.id) ?? []).map((t) => ({ id: t.id, amountPence: t.amount_pence, date: t.date, categoryId: t.category_id, fundId: t.fund_id })),
      ),
    })),
  };
}

/** What the Add form suggests categories from: each name's newest category, and this budget's count per category. */
export type CategoryHints = { lastByName: Record<string, string>; usage: Record<string, number> };

/** How far back names are remembered: the newest expenses only. */
const HINT_HISTORY = 400;

export async function loadCategoryHints(supabase: Db, today: IsoDate): Promise<CategoryHints> {
  const [paydays, recent] = await Promise.all([
    loadPayContext(supabase),
    supabase
      .from("transactions")
      .select("name, category_id, date")
      .order("date", { ascending: false })
      .limit(HINT_HISTORY),
  ]);
  if (recent.error) throw recent.error;
  const period = budgetPeriodContaining(today, paydays);
  const lastByName: Record<string, string> = {};
  const usage: Record<string, number> = {};
  for (const t of recent.data) {
    const key = nameKey(t.name);
    if (key && !(key in lastByName)) lastByName[key] = t.category_id;
    if (t.date >= period.start && t.date <= period.end) usage[t.category_id] = (usage[t.category_id] ?? 0) + 1;
  }
  return { lastByName, usage };
}

/** One of the user's expenses, or null for an unknown id or another user's (RLS hides it). */
export async function loadTransaction(supabase: Db, id: string): Promise<ExpenseRecord | null> {
  if (!isId(id)) return null;
  const { data, error } = await supabase
    .from("transactions")
    .select(
      "id, name, amount_pence, date, category_id, fund_id, debt_id, account_label, notes, recurring_rule_id, recurring_rules(frequency, end_date), source, trip_override, trip_id, paid_with, cash_currency, cash_amount, cash_spends(local_amount, home_amount, cash_withdrawals(local_amount, home_amount, date, created_at))",
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return {
    id: data.id,
    name: data.name,
    amountPence: data.amount_pence,
    date: data.date,
    categoryId: data.category_id,
    fundId: data.fund_id,
    debtId: data.debt_id,
    accountLabel: data.account_label,
    notes: data.notes,
    recurringRuleId: data.recurring_rule_id,
    repeat: data.recurring_rules && data.recurring_rules.end_date === null ? (data.recurring_rules.frequency as Frequency) : null,
    automatic: isAutomatic(data),
    trip: !data.trip_override ? "auto" : (data.trip_id ?? "none"),
    paidWith: data.paid_with === "cash" ? "cash" : "card",
    cash: data.paid_with === "cash" && data.cash_currency && data.cash_amount ? { currency: data.cash_currency, amount: data.cash_amount } : null,
    cashParts: [...(data.cash_spends ?? [])]
      .sort((a, b) => {
        const x = a.cash_withdrawals;
        const y = b.cash_withdrawals;
        if (!x || !y) return 0;
        return x.date !== y.date ? (x.date < y.date ? -1 : 1) : x.created_at < y.created_at ? -1 : 1;
      })
      .map((p) => ({
        local: p.local_amount,
        home: p.home_amount,
        withdrawalLocal: p.cash_withdrawals?.local_amount ?? p.local_amount,
        withdrawalHome: p.cash_withdrawals?.home_amount ?? p.home_amount,
      })),
  };
}

/**
 * Records a manual expense and returns its id. The category and fund must be
 * the user's: the composite foreign keys refuse anyone else's, which throws
 * MissingReferenceError.
 */
export async function createTransaction(supabase: Db, input: TransactionInput): Promise<string> {
  const { data, error } = await supabase.from("transactions").insert(columns(input)).select("id").single();
  if (isForeignKeyViolation(error)) throw new MissingReferenceError();
  if (error) throw error;
  return data.id;
}

/**
 * Replaces an expense's entered values; optional ones left out are cleared.
 * Editing checks it: an auto-added payment is unchecked only until confirmed
 * or edited (§5.8). Throws TransactionNotFoundError for an unknown id or
 * another user's expense, MissingReferenceError for a category or fund that
 * isn't theirs, and DuplicateOccurrenceError for a recurring payment moved
 * onto a date its rule already has a payment on.
 */
export async function updateTransaction(supabase: Db, id: string, input: TransactionInput): Promise<void> {
  const { data, error } = await supabase
    .from("transactions")
    .update({ ...columns(input), unchecked: false })
    .eq("id", id)
    .select("id");
  if (isForeignKeyViolation(error)) throw new MissingReferenceError();
  if (isDuplicateOccurrence(error)) throw new DuplicateOccurrenceError();
  if (error) throw error;
  if (data.length === 0) throw new TransactionNotFoundError();
}

/** Deletes an expense. Throws TransactionNotFoundError for an unknown id or another user's expense. */
export async function deleteTransaction(supabase: Db, id: string): Promise<void> {
  const { data, error } = await supabase.from("transactions").delete().eq("id", id).select("id");
  if (error) throw error;
  if (data.length === 0) throw new TransactionNotFoundError();
}

/**
 * Saves the expense form: creates the expense (`id` null) or updates it, and
 * returns its id. Editing an expense checks it. These go through the
 * save_expense RPC, so everything is saved together or not at all:
 * - a new category (created with no allocation, so it shows "no budget yet");
 * - Repeat on a new expense (a recurring rule made from it, which becomes its
 *   first payment). Repeat is ignored when editing;
 * - "This and future payments" (`amountScope`) on a recurring payment: the
 *   rule's price from its date and the amounts of its later unchecked
 *   payments (worked out here with calc), with the expense itself.
 * The Trip choice (`trip`) is saved with the expense either way; left out,
 * a new expense is automatic and an edit keeps its trip.
 */
export async function saveExpense(supabase: Db, id: string | null, input: ExpenseInput): Promise<string> {
  const { category, repeat: asked, amountScope, ...rest } = input;
  const { paidWith, cash: cashInput, ...card } = rest;
  const repeat = id === null ? asked : undefined;
  const thisAndFuture = id !== null && amountScope === "this_and_future";
  const cash = paidWith === "cash" ? cashInput : undefined;
  // Only a new card expense skips the RPC: an edit may switch card and cash,
  // and cash is priced by the database.
  if ("id" in category && !repeat && !thisAndFuture && id === null && !cash) {
    return createTransaction(supabase, { ...card, categoryId: category.id });
  }

  const priceUpdates = thisAndFuture ? await laterPaymentAmounts(supabase, id, rest.date, rest.amountPence) : [];
  const { data, error } = await supabase.rpc("save_expense", {
    p_name: rest.name,
    p_amount_pence: rest.amountPence,
    p_date: rest.date,
    ...(id ? { p_id: id } : {}),
    ...("id" in category
      ? { p_category_id: category.id }
      : { p_new_category_name: category.name, p_new_category_kind: category.kind }),
    ...(rest.fundId ? { p_fund_id: rest.fundId } : {}),
    ...(rest.accountLabel ? { p_account_label: rest.accountLabel } : {}),
    ...(rest.notes ? { p_notes: rest.notes } : {}),
    ...(repeat ? { p_repeat: repeat } : {}),
    ...(thisAndFuture ? { p_amount_scope: "this_and_future", p_price_updates: priceUpdates } : {}),
    ...(rest.trip ? { p_trip: rest.trip } : {}),
    ...(cash ? { p_paid_with: "cash", p_cash_currency: cash.currency, p_cash_amount: cash.amount } : {}),
  });
  if (error?.code === "PT411" && cash) throw new NotEnoughCashError(Number((error as { details?: string }).details ?? 0), cash.currency);
  if (isDuplicateOccurrence(error)) throw new DuplicateOccurrenceError();
  if (error?.code === "23505" && !("id" in category)) throw new NameTakenError(category.name);
  if (isForeignKeyViolation(error)) throw new MissingReferenceError();
  if (error?.code === "P0002") throw new TransactionNotFoundError();
  if (error?.code === "PT409") throw new RecurringChangedError();
  if (error) throw error;
  return data;
}


/**
 * Sets, changes or removes Repeat on a saved expense (B10, B10q): set_expense_repeat makes its recurring
 * payment, starts the schedule again from it at a new frequency, or ends it ("Never", null) so the payments
 * already added stay and no more are added. Throws TransactionNotFoundError for an unknown id or another
 * user's expense, NotRepeatableError for a cash expense.
 */
export async function setExpenseRepeat(supabase: Db, id: string, repeat: Frequency | null, today: IsoDate): Promise<void> {
  const { error } = await supabase.rpc("set_expense_repeat", { p_id: id, p_repeat: repeat, p_today: today });
  if (error?.code === "P0002") throw new TransactionNotFoundError();
  if (error?.code === "22023" && (error.message ?? "").includes("paid by card")) throw new NotRepeatableError();
  if (error) throw error;
}

/** What deleting an expense returns, for its Undo: the row, its cash parts and its trip cost links (0037). */
export type DeletedExpense = Json;

/**
 * Deletes an expense with no "Are you sure?" (B1d, R131) and returns what Undo needs to put it back.
 * Throws TransactionNotFoundError for an unknown id or another user's expense.
 */
export async function deleteExpense(supabase: Db, id: string): Promise<DeletedExpense> {
  const { data, error } = await supabase.rpc("delete_expense", { p_id: id });
  if (error?.code === "P0002") throw new TransactionNotFoundError();
  if (error) throw error;
  return data;
}

/** Undo of deleteExpense: puts the expense back as it was and returns its id. ExpenseUndoRefusedError when it can't. */
export async function undoDeleteExpense(supabase: Db, deleted: DeletedExpense): Promise<string> {
  const { data, error } = await supabase.rpc("undo_delete_expense", { p_snapshot: deleted });
  if (error?.code === "PT409" || error?.code === "22023") throw new ExpenseUndoRefusedError();
  if (error) throw error;
  return data;
}

/**
 * Saves a manual expense as the recurring payment due on `dueDate` that it matches (C2n, R133): it is
 * linked to the rule and that date is skipped, so the recurring job never adds it again and it leaves
 * Coming up. PaymentNotMatchedError when the match doesn't hold (count_as_recurring_payment checks it).
 */
export async function countAsPayment(supabase: Db, txnId: string, ruleId: string, dueDate: IsoDate): Promise<void> {
  const { error } = await supabase.rpc("count_as_recurring_payment", { p_transaction_id: txnId, p_rule_id: ruleId, p_due_date: dueDate });
  if (error?.code === "PT409") throw new PaymentNotMatchedError();
  if (error) throw error;
}
