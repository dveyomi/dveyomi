import { SOURCE_ADDED_EARLY } from "./automatic";
import {
  addDays,
  amountOn,
  DETECTION_WINDOW_DAYS,
  currentAmount,
  detectRecurring,
  dueBetween,
  dueOccurrences,
  nameKey,
  nextDue,
  budgetPeriodContaining,
  recurringStatus,
  todayIn,
  withPriceChange,
  type DueItem,
  type DueRule,
  type Frequency,
  type IsoDate,
  type Period,
  type Price,
  type RecurringStatus,
  type Rule,
} from "@/lib/calc";
import { allRows } from "./paging";
import { loadPayContext } from "./payday";
import type { Kind } from "@/lib/validation/budgetEdit";
import { loadDebts } from "./debts";
import type { Db } from "./types";

/**
 * Recurring payments (§5.8). Schedules, prices, amounts and detection come
 * from src/lib/calc; this module reads and writes the rows. Writes that touch
 * more than one row go through the 0007 RPCs, so they are all or nothing.
 */

/** A recurring payment as the list shows it. */
export type RecurringItem = {
  id: string;
  name: string;
  categoryId: string;
  categoryName: string;
  /** Needs or wants, from the category. */
  categoryKind: Kind;
  fundId: string | null;
  frequency: Frequency;
  rule: Rule;
  prices: Price[];
  /** The price today (or the first price, for one that starts later). */
  currentPence: number;
  /** What the next payment will be (the price on nextDue; currentPence once it has ended): what E2 lists and E7 edits. */
  nextPence: number;
  /** The next payment still to be added, or null once it has ended. */
  nextDue: IsoDate | null;
  status: RecurringStatus;
  /** The debt each payment brings down, and what is left on it; null when not linked. */
  debt: { name: string; leftPence: number } | null;
  /** The linked debt's id (E7's "Pays off a debt"). */
  debtId: string | null;
};

export type RecurringView = {
  /** The budget period containing today: what "Frees £X this period" counts. */
  period: Period;
  rules: RecurringItem[];
};

/**
 * A hit from detection, as the Expenses tab offers it (E6): "Is Netflix a monthly payment? You paid
 * £10.99 on 20 Sep, 20 Oct and 20 Nov." The amount is the latest payment's, the dates the three
 * payments found (oldest first), and nextDate the one after the latest, for E6y's toast.
 */
export type DetectionSuggestion = {
  name: string;
  nameKey: string;
  frequency: Frequency;
  amountPence: number;
  dates: IsoDate[];
  nextDate: IsoDate | null;
};

/** The recurring payment isn't one of the user's (or has been deleted). */
export class RuleNotFoundError extends Error {
  constructor() {
    super("This recurring payment no longer exists. Reload and try again.");
    this.name = "RuleNotFoundError";
  }
}

/** Save picked a next payment on or before one already added (E7): pick a later date. */
export class NextAlreadyAddedError extends Error {
  constructor() {
    super("That payment has already been added.");
    this.name = "NextAlreadyAddedError";
  }
}

/** The payment changed meanwhile (another tab or the hourly job). */
export class RecurringChangedError extends Error {
  constructor() {
    super("This recurring payment changed in the meantime. Reload and try again.");
    this.name = "RecurringChangedError";
  }
}

/** The expense isn't one of the user's recurring payments. */
export class NotRecurringError extends Error {
  constructor() {
    super("This expense isn't a recurring payment any more. Reload and try again.");
    this.name = "NotRecurringError";
  }
}

type RuleRow = {
  id: string;
  user_id: string;
  name: string;
  category_id: string;
  fund_id: string | null;
  debt_id: string | null;
  frequency: string;
  anchor_date: string;
  end_date: string | null;
  paused_until: string | null;
  skipped_dates: string[];
  generated_through: string | null;
  recurring_prices: { effective_from: string; amount_pence: number }[];
};

const RULE_COLUMNS =
  "id, user_id, name, category_id, fund_id, debt_id, frequency, anchor_date, end_date, paused_until, skipped_dates, generated_through, recurring_prices(effective_from, amount_pence)";

const toRule = (r: RuleRow): Rule => ({
  frequency: r.frequency as Frequency,
  anchorDate: r.anchor_date,
  endDate: r.end_date,
  pausedUntil: r.paused_until,
  skippedDates: r.skipped_dates,
});

const toPrices = (r: RuleRow): Price[] =>
  r.recurring_prices.map((p) => ({ effectiveFrom: p.effective_from, amountPence: p.amount_pence }));

/** The first day not yet generated: the day after generated_through, or the anchor. */
const firstUngenerated = (r: Pick<RuleRow, "anchor_date" | "generated_through">): IsoDate =>
  r.generated_through ? addDays(r.generated_through, 1) : r.anchor_date;

/** The first day a payment could still be added: today, or later if today's is already in. */
const upcomingFrom = (r: Pick<RuleRow, "anchor_date" | "generated_through">, today: IsoDate): IsoDate => {
  const next = firstUngenerated(r);
  return next > today ? next : today;
};

async function loadRule(supabase: Db, id: string): Promise<RuleRow> {
  const { data, error } = await supabase.from("recurring_rules").select(RULE_COLUMNS).eq("id", id).maybeSingle();
  if (error) throw error;
  if (!data) throw new RuleNotFoundError();
  return data as RuleRow;
}

async function updateRule(
  supabase: Db,
  id: string,
  patch: { paused_until?: IsoDate | null; end_date?: IsoDate; skipped_dates?: IsoDate[] },
): Promise<void> {
  const { data, error } = await supabase.from("recurring_rules").update(patch).eq("id", id).select("id");
  if (error) throw error;
  if (data.length === 0) throw new RuleNotFoundError();
}

/**
 * Adds every payment due from each of the user's rules, from where it last
 * left off (its anchor at first) up to the user's local today in `timezone`
 * at `now`. Paused, skipped and post-end dates are left out; amounts come
 * from the price history via amountOn. Payments are added unchecked, source
 * 'recurring', not in a trip (AT_HOME), and `on conflict do nothing` means none is added twice.
 * Each rule's generated_through then moves to today, so a payment the user
 * deleted is not added again. A due date with no price yet (which the RPCs
 * never create) stops that rule there: it is logged, nothing from it on is
 * added, and generated_through stays before it, so it is added once priced.
 * Returns how many were added.
 *
 * Concurrency: the rules are read, then payments inserted, then the
 * watermarks moved, in three statements. Two overlapping runs (the hourly
 * job and a catch-up) compute the same dates; the unique key drops the
 * duplicates, and the watermark update only ever moves forward. A pause,
 * skip or price change written between the read and the insert can't affect
 * dates already computed, all of them on or before today; pauseRule and
 * skipNext run this first, so they only ever change dates after today.
 *
 * `supabase` is the user's own client (RLS) or the service role (the hourly
 * job); either way only `userId`'s rules and rows are touched.
 */
/**
 * A recurring payment is a bill at home (rent, phone, Netflix), so one added for you (on its due day, or
 * with "Add it now") is never counted in a trip because its date falls in one: it goes in as "not in a
 * trip". To count one in a trip, edit it and pick the trip. (26 Dec, David: "if I put it initially as not
 * part of a trip, it should not be part of the trip when it falls on the trip date".)
 */
const AT_HOME = { trip_override: true, trip_id: null } as const;

export async function generateDue(supabase: Db, userId: string, timezone: string, now: Date): Promise<number> {
  const today = todayIn(timezone, now);
  const { data, error } = await supabase
    .from("recurring_rules")
    .select(RULE_COLUMNS)
    .eq("user_id", userId)
    .or(`generated_through.is.null,generated_through.lt.${today}`);
  if (error) throw error;
  const rules = data as RuleRow[];
  if (rules.length === 0) return 0;

  const inserts = [];
  /** How far each rule is now generated: rule ids by date. */
  const marks = new Map<IsoDate, string[]>();
  for (const r of rules) {
    const prices = toPrices(r);
    const due = dueOccurrences(toRule(r), firstUngenerated(r), today);
    const unpriced = due.findIndex((date) => !prices.some((p) => p.effectiveFrom <= date));
    if (unpriced >= 0) console.error("generateDue: no price for a due payment", r.id, due[unpriced]);
    const ready = unpriced >= 0 ? due.slice(0, unpriced) : due;
    for (const date of ready) {
      inserts.push({
        user_id: userId,
        recurring_rule_id: r.id,
        name: r.name,
        category_id: r.category_id,
        fund_id: r.fund_id,
        debt_id: r.debt_id,
        date,
        amount_pence: amountOn(prices, date),
        unchecked: true,
        source: "recurring",
        ...AT_HOME,
      });
    }
    const markTo = unpriced >= 0 ? addDays(due[unpriced], -1) : today;
    // A rule whose anchor hasn't come (or whose first date has no price) stays unmarked.
    if (markTo >= r.anchor_date && (r.generated_through === null || markTo > r.generated_through)) {
      marks.set(markTo, [...(marks.get(markTo) ?? []), r.id]);
    }
  }

  let added = 0;
  if (inserts.length > 0) {
    const { data: rows, error: insertError } = await supabase
      .from("transactions")
      .upsert(inserts, { onConflict: "user_id,recurring_rule_id,date", ignoreDuplicates: true })
      .select("id");
    if (insertError) throw insertError;
    added = rows.length;
  }

  for (const [markTo, ids] of marks) {
    const { error: markError } = await supabase
      .from("recurring_rules")
      .update({ generated_through: markTo })
      .eq("user_id", userId)
      .in("id", ids)
      .or(`generated_through.is.null,generated_through.lt.${markTo}`);
    if (markError) throw markError;
  }
  return added;
}

export type NewRule = {
  name: string;
  categoryId: string;
  fundId: string | null;
  frequency: Frequency;
  anchorDate: IsoDate;
  amountPence: number;
  /** Past expenses (no rule yet) to link as its first, checked payments; the anchor is the latest. */
  linkTxnIds?: string[];
  /** Made by "Yes, add it" (E6y), so its Undo may take it back. */
  madeFromSuggestion?: boolean;
};

/** Creates a rule and its first price (and links past payments), all at once. Returns its id. */
export async function createRule(supabase: Db, input: NewRule): Promise<string> {
  const { data, error } = await supabase.rpc("create_recurring_rule", {
    p_name: input.name,
    p_category_id: input.categoryId,
    p_frequency: input.frequency,
    p_anchor_date: input.anchorDate,
    p_amount_pence: input.amountPence,
    ...(input.fundId ? { p_fund_id: input.fundId } : {}),
    p_link_ids: input.linkTxnIds ?? [],
    ...(input.madeFromSuggestion ? { p_made_from_suggestion: true } : {}),
  });
  if (error?.code === "PT409") throw new RecurringChangedError();
  if (error) throw error;
  return data;
}

/** The date of the rule's latest payment in expenses (added by the app or linked), or null. */
async function lastPaymentDate(supabase: Db, id: string): Promise<IsoDate | null> {
  const { data, error } = await supabase
    .from("transactions")
    .select("date")
    .eq("recurring_rule_id", id)
    .order("date", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return (data?.date as IsoDate | undefined) ?? null;
}

/** Adds the rule's owner's payments due up to their today first, so a change applies only after today. */
async function catchUp(supabase: Db, id: string, timezone: string, now: Date): Promise<RuleRow> {
  const row = await loadRule(supabase, id);
  await generateDue(supabase, row.user_id, timezone, now);
  return loadRule(supabase, id);
}

/**
 * Pauses a rule: nothing is added before `until`; payments start again that
 * day. Payments already due up to today (in `timezone` at `now`) are added
 * first: they were paid, so the pause doesn't skip them.
 */
export async function pauseRule(supabase: Db, id: string, until: IsoDate, timezone: string, now: Date): Promise<void> {
  await catchUp(supabase, id, timezone, now);
  await updateRule(supabase, id, { paused_until: until });
}

/** Ends a pause now. Payments the pause passed over stay skipped. */
export async function resumeRule(supabase: Db, id: string): Promise<void> {
  await updateRule(supabase, id, { paused_until: null });
}

/**
 * Skips the next payment after the ones already due: payments due up to
 * today (in `timezone` at `now`) are added first, then the next one is
 * skipped. Returns that date, or null if none is left.
 */
export async function skipNext(supabase: Db, id: string, timezone: string, now: Date): Promise<IsoDate | null> {
  const row = await catchUp(supabase, id, timezone, now);
  const date = nextDue(toRule(row), upcomingFrom(row, todayIn(timezone, now)));
  if (date === null) return null;
  await updateRule(supabase, id, { skipped_dates: [...row.skipped_dates, date] });
  return date;
}

/** Skips one date of a rule (once, however often asked). */
export async function skipDate(supabase: Db, id: string, date: IsoDate): Promise<void> {
  const row = await loadRule(supabase, id);
  if (row.skipped_dates.includes(date)) return;
  await updateRule(supabase, id, { skipped_dates: [...row.skipped_dates, date] });
}

/**
 * "Add it now": adds the payment due on `date` as an expense dated `today`, at
 * `date`'s price, checked, then skips `date` so it isn't added again.
 */
export async function addEarly(supabase: Db, id: string, date: IsoDate, today: IsoDate): Promise<string> {
  const row = await loadRule(supabase, id);
  const { data, error } = await supabase
    .from("transactions")
    .insert({
      user_id: row.user_id,
      recurring_rule_id: row.id,
      name: row.name,
      category_id: row.category_id,
      fund_id: row.fund_id,
      date: today,
      amount_pence: amountOn(toPrices(row), date),
      unchecked: false,
      source: SOURCE_ADDED_EARLY,
      ...AT_HOME,
    })
    .select("id")
    .single();
  if (error) throw error;
  await skipDate(supabase, id, date);
  return data.id;
}

/** Stops a rule after `endDate` (inclusive). Payments already added stay. */
export async function cancelRule(supabase: Db, id: string, endDate: IsoDate): Promise<void> {
  const row = await loadRule(supabase, id);
  // A rule that hasn't started yet ends on its anchor, the earliest allowed.
  await updateRule(supabase, id, { end_date: endDate < row.anchor_date ? row.anchor_date : endDate });
}

/** The amounts (amountOn under `prices`) for the rule's unchecked payments matching `include`. */
async function repriced(supabase: Db, ruleId: string, prices: Price[], from: IsoDate, include: (t: { id: string; date: IsoDate; unchecked: boolean }) => boolean) {
  const data = await allRows((count) =>
    supabase.from("transactions").select("id, date, unchecked", count).eq("recurring_rule_id", ruleId).gte("date", from).order("id"),
  );
  return data.filter(include).map((t) => ({ id: t.id, amount_pence: amountOn(prices, t.date) }));
}

/**
 * For "This and future payments" on expense `txnId` (save_expense): the new
 * amounts of its rule's later payments still unchecked, once the price from
 * `date` is `amountPence` (withPriceChange, then amountOn per payment).
 */
export async function laterPaymentAmounts(
  supabase: Db,
  txnId: string,
  date: IsoDate,
  amountPence: number,
): Promise<{ id: string; amount_pence: number }[]> {
  const { data: txn, error } = await supabase.from("transactions").select("recurring_rule_id").eq("id", txnId).maybeSingle();
  if (error) throw error;
  if (!txn?.recurring_rule_id) throw new NotRecurringError();
  const row = await loadRule(supabase, txn.recurring_rule_id);
  const prices = withPriceChange(toPrices(row), date, amountPence);
  return repriced(supabase, row.id, prices, date, (t) => t.unchecked && t.date > date && t.id !== txnId);
}

/**
 * Changes a rule's price from `from` on (withPriceChange), and moves every
 * payment already added on or after `from` that is still unchecked to its
 * new amount (amountOn), plus `editedTxnId` (the payment being edited), which
 * is also marked checked. Earlier payments keep their amounts. All in one RPC.
 */
async function applyPrice(supabase: Db, row: RuleRow, from: IsoDate, amountPence: number, editedTxnId?: string) {
  const prices = withPriceChange(toPrices(row), from, amountPence);
  const updates = await repriced(supabase, row.id, prices, from, (t) => t.unchecked || t.id === editedTxnId);
  const { error: rpcError } = await supabase.rpc("apply_recurring_price", {
    p_rule_id: row.id,
    p_from: from,
    p_amount_pence: amountPence,
    p_updates: updates,
    ...(editedTxnId ? { p_checked_id: editedTxnId } : {}),
  });
  if (rpcError?.code === "P0002") throw new RuleNotFoundError();
  if (rpcError?.code === "PT409") throw new RecurringChangedError();
  if (rpcError) throw rpcError;
}

/** "Change amount" on the list: the rule costs `amountPence` from `from` on. */
export async function changePrice(supabase: Db, ruleId: string, from: IsoDate, amountPence: number): Promise<void> {
  await applyPrice(supabase, await loadRule(supabase, ruleId), from, amountPence);
}

/**
 * Changes a recurring payment's amount. "this": only that payment. "this_and_future":
 * that payment, the rule's price from its date, and later payments still unchecked.
 * Either way the edited payment is now checked (§5.8: unchecked until confirmed or edited).
 */
export async function editOccurrence(
  supabase: Db,
  txnId: string,
  scope: "this" | "this_and_future",
  amountPence: number,
): Promise<void> {
  const { data: txn, error } = await supabase
    .from("transactions")
    .select("id, date, recurring_rule_id")
    .eq("id", txnId)
    .maybeSingle();
  if (error) throw error;
  if (!txn?.recurring_rule_id) throw new NotRecurringError();
  if (scope === "this") {
    const { error: updateError } = await supabase.from("transactions").update({ amount_pence: amountPence, unchecked: false }).eq("id", txnId);
    if (updateError) throw updateError;
    return;
  }
  await applyPrice(supabase, await loadRule(supabase, txn.recurring_rule_id), txn.date, amountPence, txnId);
}

/** Marks an auto-added payment as checked. */
export async function confirmOccurrence(supabase: Db, txnId: string): Promise<void> {
  const { data, error } = await supabase.from("transactions").update({ unchecked: false }).eq("id", txnId).select("id");
  if (error) throw error;
  if (data.length === 0) throw new NotRecurringError();
}

/** The user's recurring payments for the list, soonest first; ended ones last. */
export async function loadRecurringView(supabase: Db, today: IsoDate): Promise<RecurringView> {
  const [paydays, rulesRes, categoriesRes, debts] = await Promise.all([
    loadPayContext(supabase),
    supabase.from("recurring_rules").select(RULE_COLUMNS).order("name"),
    supabase.from("categories").select("id, name, kind"),
    loadDebts(supabase),
  ]);
  const debtById = new Map([...debts.debts, ...debts.cleared].map((d) => [d.id, { name: d.name, leftPence: d.leftPence }]));
  if (rulesRes.error) throw rulesRes.error;
  if (categoriesRes.error) throw categoriesRes.error;
  const names = new Map(categoriesRes.data.map((c) => [c.id, c.name]));
  const kinds = new Map(categoriesRes.data.map((c) => [c.id, c.kind as Kind]));

  const rules = (rulesRes.data as RuleRow[]).map((r): RecurringItem => {
    const rule = toRule(r);
    const prices = toPrices(r);
    const next = nextDue(rule, upcomingFrom(r, today));
    return {
      id: r.id,
      name: r.name,
      categoryId: r.category_id,
      categoryName: names.get(r.category_id) ?? "",
      categoryKind: kinds.get(r.category_id) ?? "want",
      fundId: r.fund_id,
      frequency: rule.frequency,
      rule,
      prices,
      currentPence: currentAmount(prices, today),
      nextDue: next,
      nextPence: next ? amountOn(prices, next) : currentAmount(prices, today),
      status: recurringStatus(rule, today),
      debt: r.debt_id ? (debtById.get(r.debt_id) ?? null) : null,
      debtId: r.debt_id ?? null,
    };
  });
  const order = (r: RecurringItem) => r.nextDue ?? "9999-12-31";
  rules.sort((a, b) => (order(a) < order(b) ? -1 : order(a) > order(b) ? 1 : a.name.localeCompare(b.name)));
  return { period: budgetPeriodContaining(today, paydays), rules };
}

/** A recurring payment already added as an expense this budget. */
export type PaidItem = { ruleId: string; name: string; categoryId: string; date: IsoDate; pence: number };

/** What is due and paid around the budget containing today (Expenses, Budget, Recurring payments). */
export type UpcomingView = {
  /** The budget containing today. */
  period: Period;
  /** The budget after it. */
  nextPeriod: Period;
  /** Due from today to the end of this budget, not yet added. */
  due: DueItem[];
  /** Due in the next budget. */
  next: DueItem[];
  /** Added as expenses from the start of this budget to today, newest first. */
  paid: PaidItem[];
  /** Any recurring payment that has not ended. */
  hasRules: boolean;
};

/** The rules as dueBetween reads them, and their occurrences from `today` already added as expenses. */
function dueInputs(rows: RuleRow[], today: IsoDate): { logged: Set<string>; dueRules: DueRule[] } {
  const logged = new Set<string>();
  for (const r of rows) {
    if (!r.generated_through) continue;
    for (const d of dueOccurrences(toRule(r), today, r.generated_through)) logged.add(`${r.id}|${d}`);
  }
  const dueRules = rows.map((r) => {
    const rule = toRule(r);
    return { id: r.id, name: r.name, categoryId: r.category_id, frequency: rule.frequency, rule, prices: toPrices(r) };
  });
  return { logged, dueRules };
}

/**
 * The bills the daily figure holds back (R4): payments due from `from` to `to`, both included,
 * not yet added as expenses, worked out as loadUpcoming does. Payments a fund pays are left out:
 * fund-paid expenses never come out of left to spend, so they need nothing held back.
 */
export async function loadBillsDue(supabase: Db, from: IsoDate, to: IsoDate): Promise<DueItem[]> {
  const res = await supabase.from("recurring_rules").select(RULE_COLUMNS).is("fund_id", null);
  if (res.error) throw res.error;
  const { logged, dueRules } = dueInputs(res.data as RuleRow[], from);
  return dueBetween(dueRules, from, to, logged);
}

/**
 * What is due this budget and next, and what was paid so far. An occurrence on
 * or before a rule's generated_through is already an expense, so it is paid,
 * not due.
 */
export async function loadUpcoming(supabase: Db, today: IsoDate): Promise<UpcomingView> {
  const [paydays, rulesRes] = await Promise.all([loadPayContext(supabase), supabase.from("recurring_rules").select(RULE_COLUMNS)]);
  if (rulesRes.error) throw rulesRes.error;
  // Stored budgets keep their dates; the next one, if not stored yet, follows the pay settings.
  const period = budgetPeriodContaining(today, paydays);
  const nextPeriod = budgetPeriodContaining(period.nextStart, paydays);
  const rows = rulesRes.data as RuleRow[];

  const paidRes = await supabase
    .from("transactions")
    .select("recurring_rule_id, name, category_id, date, amount_pence")
    .not("recurring_rule_id", "is", null)
    .gte("date", period.start)
    .lte("date", today)
    .order("date", { ascending: false });
  if (paidRes.error) throw paidRes.error;

  const { logged, dueRules } = dueInputs(rows, today);
  return {
    period,
    nextPeriod,
    due: dueBetween(dueRules, today, period.end, logged),
    next: dueBetween(dueRules, nextPeriod.start, nextPeriod.end, logged),
    paid: paidRes.data.map((t) => ({
      ruleId: t.recurring_rule_id as string,
      name: t.name,
      categoryId: t.category_id,
      date: t.date,
      pence: t.amount_pence,
    })),
    hasRules: rows.some((r) => r.end_date === null || r.end_date >= today),
  };
}

type DetectionTxn = { id: string; name: string; date: IsoDate; amount_pence: number; category_id: string; fund_id: string | null };

/**
 * Detection over the user's manual expenses with no rule, read once over the
 * widest window (annual payments), then each hit kept only if its three
 * payments fall inside its own frequency's window (detectionWindowDays), less
 * dismissed names and names of existing rules.
 */
async function detect(supabase: Db, today: IsoDate) {
  const widest = Math.max(...Object.values(DETECTION_WINDOW_DAYS));
  const [txns, dismissals, rules] = await Promise.all([
    allRows((count) =>
      supabase
        .from("transactions")
        .select("id, name, date, amount_pence, category_id, fund_id", count)
        .is("recurring_rule_id", null)
        .eq("source", "manual")
        .gte("date", addDays(today, -widest))
        .lte("date", today)
        .order("date", { ascending: false })
        .order("id", { ascending: false }),
    ),
    supabase.from("recurring_dismissals").select("name_key"),
    supabase.from("recurring_rules").select("name"),
  ]);
  if (dismissals.error) throw dismissals.error;
  if (rules.error) throw rules.error;
  const known = new Set([
    ...dismissals.data.map((d) => d.name_key),
    ...rules.data.map((r) => nameKey(r.name)),
  ]);
  return detectRecurring(txns as DetectionTxn[])
    .filter((hit) => !known.has(hit.nameKey))
    .filter((hit) => hit.payments[0].date >= addDays(today, -DETECTION_WINDOW_DAYS[hit.frequency]))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Payments that look recurring and the user hasn't answered yet, for the Expenses tab's cards. */
export async function loadDetections(supabase: Db, today: IsoDate): Promise<DetectionSuggestion[]> {
  return (await detect(supabase, today)).map(({ name, nameKey, frequency, payments }) => {
    const latest = payments[payments.length - 1];
    const rule: Rule = { frequency, anchorDate: latest.date, endDate: null, pausedUntil: null, skippedDates: [] };
    return {
      name,
      nameKey,
      frequency,
      amountPence: latest.amount_pence,
      dates: payments.map((p) => p.date),
      nextDate: nextDue(rule, addDays(today > latest.date ? today : latest.date, 1)),
    };
  });
}

/**
 * "Yes, repeat it": a rule anchored on the latest payment, with its amount,
 * category and fund, linking the three payments found. Detection runs again
 * here, so only a current suggestion can be accepted. Returns the rule's id.
 */
export async function acceptDetection(supabase: Db, key: string, today: IsoDate): Promise<string> {
  const hit = (await detect(supabase, today)).find((h) => h.nameKey === key);
  if (!hit) throw new RecurringChangedError();
  const latest = hit.payments[hit.payments.length - 1];
  return createRule(supabase, {
    name: hit.name.slice(0, 50),
    categoryId: latest.category_id,
    fundId: latest.fund_id,
    frequency: hit.frequency,
    anchorDate: latest.date,
    amountPence: latest.amount_pence,
    linkTxnIds: hit.payments.map((p) => p.id),
    // Its Undo (E6y) takes back only a payment Yes made.
    madeFromSuggestion: true,
  });
}

/** "No": this name is never suggested again. */
export async function dismissDetection(supabase: Db, key: string): Promise<void> {
  const { error } = await supabase
    .from("recurring_dismissals")
    .upsert({ name_key: key }, { onConflict: "user_id,name_key", ignoreDuplicates: true });
  if (error) throw error;
}

/** Undo for "No" (E6n): the answer is forgotten, so the name is suggested again. */
export async function undoDismissDetection(supabase: Db, key: string): Promise<void> {
  const { error } = await supabase.from("recurring_dismissals").delete().eq("name_key", key);
  if (error) throw error;
}

/**
 * Undo for "Yes, add it" (E6y): undo_make_recurring puts the linked expenses back as plain
 * expenses, removes payments the rule added since (while unchecked), and deletes the rule.
 */
export async function undoMakeRecurring(supabase: Db, ruleId: string): Promise<void> {
  const { error } = await supabase.rpc("undo_make_recurring", { p_rule_id: ruleId });
  if (error?.code === "P0002") throw new RuleNotFoundError();
  if (error?.code === "PT409") throw new RecurringChangedError();
  if (error) throw error;
}

/** What Save on a payment's screen (E7) sends. fundId null = spending money; debtId null = no debt. */
export type RuleEdit = {
  id: string;
  today: IsoDate;
  /** The owner's time zone and now: payments already due are added before the schedule moves. */
  timezone: string;
  now: Date;
  name: string;
  categoryId: string;
  fundId: string | null;
  debtId: string | null;
  frequency: Frequency;
  nextDate: IsoDate;
  amountPence: number;
};

/**
 * Saves a payment's screen in one go (save_recurring_rule). When how often or the next payment
 * changed, the schedule starts again from the new next payment; otherwise it stays, and a new
 * amount applies from the next payment not yet added.
 */
export async function saveRule(supabase: Db, edit: RuleEdit): Promise<void> {
  // Add what was already due first (as pause and skip do), so moving the schedule drops nothing owed.
  const row = await catchUp(supabase, edit.id, edit.timezone, edit.now);
  const current = nextDue(toRule(row), upcomingFrom(row, edit.today));
  const reschedule = edit.frequency !== row.frequency || edit.nextDate !== current;
  if (reschedule) {
    // Already added means a payment exists on or after the date picked. generated_through is no
    // guide: the catch-up moves it to today even when nothing was due, and today must stay a choice.
    const last = await lastPaymentDate(supabase, edit.id);
    if (last !== null && edit.nextDate <= last) throw new NextAlreadyAddedError();
  }
  const { error } = await supabase.rpc("save_recurring_rule", {
    p_rule_id: edit.id,
    p_today: edit.today,
    p_name: edit.name,
    p_category_id: edit.categoryId,
    p_frequency: edit.frequency,
    p_next_date: edit.nextDate,
    p_amount_pence: edit.amountPence,
    p_reschedule: reschedule,
    ...(edit.fundId ? { p_fund_id: edit.fundId } : {}),
    ...(edit.debtId ? { p_debt_id: edit.debtId } : {}),
  });
  if (error?.code === "P0002") throw new RuleNotFoundError();
  if (error) throw error;
}

/** Delete on a payment's screen (E7): gone if it never added a payment, else ended; past payments stay. */
export async function deleteRule(supabase: Db, id: string, today: IsoDate): Promise<void> {
  const { error } = await supabase.rpc("delete_recurring_rule", { p_rule_id: id, p_today: today });
  if (error?.code === "P0002") throw new RuleNotFoundError();
  if (error) throw error;
}

/** The recurring payment an expense belongs to, or null. */
export async function ruleOfTransaction(supabase: Db, txnId: string): Promise<string | null> {
  const { data, error } = await supabase.from("transactions").select("recurring_rule_id").eq("id", txnId).maybeSingle();
  if (error) throw error;
  return data?.recurring_rule_id ?? null;
}

/** What a payment's screen chooses from (E7, E8): categories with their icon and colour, funds, and debts not yet paid off. */
export type PaymentOptionsView = {
  categories: { id: string; name: string; kind: Kind; icon: string | null; colour: string | null }[];
  funds: { id: string; name: string }[];
  debts: { id: string; name: string }[];
};

export async function loadPaymentOptions(supabase: Db): Promise<PaymentOptionsView> {
  const [categories, funds, debts] = await Promise.all([
    supabase.from("categories").select("id, name, kind, icon, colour").order("name"),
    supabase.from("funds").select("id, name").order("name"),
    supabase.from("debts").select("id, name").is("paid_off_at", null).order("name"),
  ]);
  if (categories.error) throw categories.error;
  if (funds.error) throw funds.error;
  if (debts.error) throw debts.error;
  return {
    categories: categories.data.map((c) => ({ id: c.id, name: c.name, kind: c.kind as Kind, icon: c.icon, colour: c.colour })),
    funds: funds.data,
    debts: debts.data,
  };
}
