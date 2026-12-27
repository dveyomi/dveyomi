"use server";

import { DebtNotFoundError, linkExpenseToDebt, linkRuleToDebt } from "@/lib/data/debts";
import { loadUpcoming, ruleOfTransaction } from "@/lib/data/recurring";

import { localizeError } from "@/i18n/errors";
import { getServerI18n } from "@/i18n/server";
import { revalidatePath } from "next/cache";
import { NotEnoughCashError } from "@/lib/data/cash";
import { redirect } from "next/navigation";
import { NameTakenError } from "@/lib/data/budgetEdit";
import { loadBudgetView } from "@/lib/data/budget";
import { loadCashSources } from "@/lib/data/cash";
import { fundCanPay } from "@/lib/data/funds";
import { loadExpenseOptions } from "@/lib/data/transactions";
import { tripCovering } from "@/lib/data/trips";
import { isIsoDate } from "@/lib/validation/expense";
import { normaliseEntries, type VoiceEntry } from "@/lib/voice/entries";
import { readEntriesWithClaude, voiceEnabled } from "@/lib/voice/claude";
import { voiceFailure } from "@/lib/voice/errors";
import type { IsoDate } from "@/lib/calc";
import { NotRecurringError, RecurringChangedError, RuleNotFoundError } from "@/lib/data/recurring";
import {
  deleteExpense,
  deleteTransaction,
  DuplicateOccurrenceError,
  ExpenseUndoRefusedError,
  undoDeleteExpense,
  type DeletedExpense,
  MissingReferenceError,
  NotRepeatableError,
  PaymentNotMatchedError,
  countAsPayment,
  saveExpense,
  setExpenseRepeat,
  TransactionNotFoundError,
} from "@/lib/data/transactions";
import { withAdded } from "@/lib/addedLink";
import { safeNext } from "@/lib/safeNext";
import { createClient, getUserId } from "@/lib/supabase/server";
import { getToday } from "@/lib/today";
import { isId } from "@/lib/validation/budgetEdit";
import { isRecord } from "@/lib/validation/common";
import { validateExpense, type ExpenseField } from "@/lib/validation/expense";

export type ExpenseActionResult = { error: string; field?: ExpenseField };

/** Which expense (none when adding) and where to go afterwards. Bound by the page, but untrusted: a client can change them. */
type Target = { id?: unknown; returnTo?: unknown };

const targetOf = (t: unknown): Target => (isRecord(t) ? t : {});

const DEFAULT_RETURN = "/expenses";

const knownError = async (e: unknown): Promise<string | null> =>
  e instanceof MissingReferenceError ||
  e instanceof TransactionNotFoundError ||
  e instanceof NotRecurringError ||
  e instanceof RuleNotFoundError ||
  e instanceof RecurringChangedError
    ? localizeError(e, await getServerI18n())
    : null;

/**
 * Saves the add/edit expense form, then returns to `returnTo` (an in-app path
 * only; /expenses otherwise). The date range is checked against the
 * server's today for the user. The input is untrusted: it is validated here,
 * and RLS and the composite foreign keys keep the expense, its category and
 * its fund to the signed-in user. Editing a recurring payment's amount with
 * `amountScope: "this_and_future"` (the form's "This and future payments")
 * also moves the rule's price from this payment's date and the later
 * payments still unchecked, in the same save; "this" changes only this
 * expense. Repeat on a new expense is saved with it; editing, a `repeat` in the form (a frequency, or
 * null for Never) is set on the saved expense after it saves (set_expense_repeat), and none leaves it.
 */
export async function saveExpenseAction(rawTarget: Target, raw: unknown): Promise<ExpenseActionResult> {
  if (!(await getUserId())) redirect("/login");
  const target = targetOf(rawTarget);
  if (target.id !== undefined && !isId(target.id)) return { error: (await getServerI18n()).m.actions.expenseNotRecognised };
  const id = target.id as string | undefined;

  const saved = await saveChecked(id ?? null, raw);
  if ("error" in saved) return saved;
  revalidatePath("/", "layout");
  const back = safeNext(target.returnTo, DEFAULT_RETURN);
  // A new one goes back named in the link, so its row can be tinted (R148).
  redirect(id ? back : withAdded(back, saved.id));
}

/** The recurring payment a new expense is (C2n): `countsAs: { ruleId, date }` from the form, or null. */
function countsAsOf(raw: unknown): { ruleId: string; date: IsoDate } | null {
  const c = isRecord(raw) && isRecord(raw.countsAs) ? raw.countsAs : null;
  return c && isId(c.ruleId) && typeof c.date === "string" && isIsoDate(c.date) ? { ruleId: c.ruleId, date: c.date as IsoDate } : null;
}

/** Validates and saves an expense, with its Repeat (see saveExpenseAction). Returns its id, or an error for the form. */
async function saveChecked(id: string | null, raw: unknown): Promise<ExpenseActionResult | { id: string }> {
  const today = await getToday();
  const checked = validateExpense(raw, today, await getServerI18n());
  if (!checked.ok) return { error: checked.error, ...(checked.field ? { field: checked.field } : {}) };

  const { repeat, debtId, ...edit } = checked.input;
  // Editing: Repeat is set apart from the save, and only when the form sends it (null is Never).
  const repeatChange = id && isRecord(raw) && "repeat" in raw ? (repeat ?? null) : undefined;
  let savedId: string;
  try {
    const supabase = await createClient();
    // Paid from a pot only if the pot holds enough, or the money would vanish from both the pot and the budget.
    if (edit.fundId && edit.paidWith !== "cash") {
      const pot = await fundCanPay(supabase, edit.fundId, edit.amountPence, id);
      if (!pot.ok) {
        const { m, fmt } = await getServerI18n();
        return { error: m.expenseForm.fundShort(pot.name, fmt.money(Math.max(pot.balancePence, 0))), field: "fund" };
      }
    }
    // A new expense the form matched to a recurring payment is saved as that payment (C2n, R133). The date
    // comes from the form, so it must be one the server still has to add, by the job's own schedule.
    const countsAs = !id && !repeat ? countsAsOf(raw) : null;
    if (countsAs) {
      const { due, next } = await loadUpcoming(supabase, today);
      if (![...due, ...next].some((d) => d.ruleId === countsAs.ruleId && d.date === countsAs.date)) throw new PaymentNotMatchedError();
    }
    savedId = await saveExpense(supabase, id, id ? edit : { ...edit, ...(repeat ? { repeat } : {}) });
    // If the link is refused, the expense comes back out, so it can never count twice.
    if (countsAs) {
      try {
        await countAsPayment(supabase, savedId, countsAs.ruleId, countsAs.date);
      } catch (e) {
        try {
          await deleteTransaction(supabase, savedId);
        } catch (undo) {
          // It stays as its own expense: say so, or the job's payment would double it unseen.
          console.error("countAsPayment refused and the expense couldn't be taken back out", e, undo);
          return { error: (await getServerI18n()).m.errors.paymentLeftOnItsOwn };
        }
        throw e;
      }
    }
    // Which debt?: link (or unlink) after saving; with Repeat, its recurring payment too, so each instalment counts.
    if (debtId !== undefined) {
      await linkExpenseToDebt(supabase, savedId, debtId);
      const ruleId = !id && repeat && debtId ? await ruleOfTransaction(supabase, savedId) : null;
      if (ruleId) await linkRuleToDebt(supabase, ruleId, debtId);
    }
    // Editing: Repeat after the debt, so a recurring payment it makes or changes pays the debt the expense now pays.
    if (id && repeatChange !== undefined) {
      await setExpenseRepeat(supabase, savedId, repeatChange, today);
      const ruleId = repeatChange && debtId ? await ruleOfTransaction(supabase, savedId) : null;
      if (ruleId) await linkRuleToDebt(supabase, ruleId, debtId!);
    }
  } catch (e) {
    if (e instanceof NameTakenError) return { error: localizeError(e, await getServerI18n()), field: "newCategory" };
    if (e instanceof DuplicateOccurrenceError) return { error: localizeError(e, await getServerI18n()), field: "date" };
    if (e instanceof NotEnoughCashError) return { error: localizeError(e, await getServerI18n()), field: "amount" };
    if (e instanceof DebtNotFoundError) return { error: localizeError(e, await getServerI18n()), field: "debt" };
    if (e instanceof PaymentNotMatchedError) return { error: localizeError(e, await getServerI18n()) };
    if (e instanceof NotRepeatableError) return { error: (await getServerI18n()).m.cash.checks.cashRepeat, field: "repeat" };
    const known = await knownError(e);
    if (known) return { error: known };
    console.error("saveExpense failed", e);
    return { error: (await getServerI18n()).m.actions.failed((await getServerI18n()).m.actions.what.saveExpense) };
  }
  return { id: savedId };
}

export type AddAnotherResult = ExpenseActionResult | { saved: { id: string; safePerDayPence: number | null; until: IsoDate | null } };

/**
 * "Add another" (§5.7): saves a new expense like saveExpenseAction but stays
 * on the form, and says what is now safe to spend each day and until when
 * (null figures when there is no budget yet).
 */
export async function addAnotherExpenseAction(raw: unknown): Promise<AddAnotherResult> {
  if (!(await getUserId())) redirect("/login");
  const saved = await saveChecked(null, raw);
  if ("error" in saved) return saved;
  revalidatePath("/", "layout");
  const { period, summary } = await loadBudgetView(await createClient(), await getToday());
  return {
    saved: { id: saved.id, safePerDayPence: summary ? summary.safeToSpendPerDayPence : null, until: summary ? period.end : null },
  };
}

/**
 * Delete on the expense's own screen (B1d, R131): no "Are you sure?". Deletes it and hands back what Undo
 * needs; the form then goes back to where it came from, which shows the toast with Undo.
 */
export async function deleteExpenseAction(rawTarget: Target): Promise<ExpenseActionResult | { deleted: DeletedExpense }> {
  if (!(await getUserId())) redirect("/login");
  const target = targetOf(rawTarget);
  if (!isId(target.id)) return { error: (await getServerI18n()).m.actions.expenseNotRecognised };

  let deleted: DeletedExpense;
  try {
    deleted = await deleteExpense(await createClient(), target.id);
  } catch (e) {
    const known = await knownError(e);
    if (known) return { error: known };
    console.error("deleteExpense failed", e);
    return { error: (await getServerI18n()).m.actions.failed((await getServerI18n()).m.actions.what.deleteExpense) };
  }
  revalidatePath("/", "layout");
  return { deleted };
}

/** The deleted toast's Undo (B1d): puts the expense back as it was. A refusal is said on the screen (R131). */
export async function undoDeleteExpenseAction(deleted: unknown): Promise<{ error?: string; id?: string }> {
  if (!(await getUserId())) redirect("/login");
  let id: string;
  try {
    id = await undoDeleteExpense(await createClient(), deleted as DeletedExpense);
  } catch (e) {
    if (e instanceof ExpenseUndoRefusedError) return { error: localizeError(e, await getServerI18n()) };
    console.error("undoDeleteExpense failed", e);
    return { error: (await getServerI18n()).m.actions.failed((await getServerI18n()).m.actions.what.undoDelete) };
  }
  revalidatePath("/", "layout");
  return { id };
}

/**
 * Deletes an expense where it is listed (the calendar's day sheet) and
 * refreshes the pages; the caller stays where it is. `id` is untrusted; RLS
 * keeps the delete to the signed-in user's own expenses.
 */
export async function removeExpenseAction(id: unknown): Promise<{ error?: string; gone?: boolean }> {
  if (!(await getUserId())) redirect("/login");
  if (!isId(id)) return { error: (await getServerI18n()).m.actions.expenseNotRecognised };

  try {
    await deleteTransaction(await createClient(), id);
  } catch (e) {
    // Already deleted (elsewhere, or by an earlier try): `gone` lets voice Undo count it as removed.
    if (e instanceof TransactionNotFoundError) return { error: (await knownError(e))!, gone: true };
    const known = await knownError(e);
    if (known) return { error: known };
    console.error("deleteTransaction failed", e);
    return { error: (await getServerI18n()).m.actions.failed((await getServerI18n()).m.actions.what.deleteExpense) };
  }
  revalidatePath("/", "layout");
  return {};
}

/** The longest text read in one go, to keep a request small. */
const MAX_VOICE_TEXT = 2000;

/**
 * "Add by voice" (§5.7): Claude reads what was said or typed into expenses for
 * the review list. Nothing is saved here. Off until ANTHROPIC_API_KEY is set.
 */
export async function readVoiceAction(text: unknown): Promise<{ error: string } | { entries: VoiceEntry[] }> {
  if (!(await getUserId())) redirect("/login");
  const i18n = await getServerI18n();
  const v = i18n.m.voice;
  if (!voiceEnabled()) return { error: v.notSetUp };
  if (typeof text !== "string" || !text.trim()) return { error: v.empty };
  const supabase = await createClient();
  const [today, { categories }, cash] = await Promise.all([getToday(), loadExpenseOptions(supabase), loadCashSources(supabase, null)]);
  const ctx = {
    today,
    home: i18n.currency,
    categories,
    cashCurrencies: Object.keys(cash).filter((code) => cash[code].some((s) => s.leftLocal > 0)),
  };
  try {
    const answer = await readEntriesWithClaude(text.trim().slice(0, MAX_VOICE_TEXT), ctx);
    if (answer === "refused") return { error: v.failed };
    const entries = normaliseEntries(answer, ctx);
    // Nothing understood is an outcome, not an error: the page shows C17 (R49).
    return { entries };
  } catch (e) {
    console.error("readEntriesWithClaude failed", e);
    const why = voiceFailure(e);
    return { error: why === "noCredit" ? v.noCredit : why === "badKey" ? v.badKey : v.failed };
  }
}

/** What saving voice entries did: the new expenses' ids (for Undo), and the trip any went into. */
export type VoiceSaveResult = { error: string; index: number; saved: number } | { error: string } | { ids: string[]; tripId: string | null };

/**
 * Saves the reviewed voice entries in order, each checked like the Add form. A row tagged Trip goes into
 * the trip its date falls in and is paid from that trip's pot; At home goes into no trip; money in a
 * foreign currency is always the trip's (R26). Stops at the first that can't be saved and says which, and
 * how many before it were saved. The page then opens Expenses, or the trip, with the saved toast (R50).
 */
export async function saveVoiceEntriesAction(entries: unknown): Promise<VoiceSaveResult> {
  if (!(await getUserId())) redirect("/login");
  if (!Array.isArray(entries) || entries.length === 0) return { error: (await getServerI18n()).m.voice.empty };
  const supabase = await createClient();
  const ids: string[] = [];
  let tripId: string | null = null;
  for (const [index, e] of entries.entries()) {
    const r = isRecord(e) ? e : {};
    const cash = r.paidWith === "cash";
    const place = cash ? "trip" : r.place === "home" || r.place === "trip" ? r.place : null;
    const trip = place === "trip" && typeof r.date === "string" && isIsoDate(r.date) ? await tripCovering(supabase, r.date) : null;
    if (trip) tripId ??= trip.id;
    // From the trip's pot only when it can cover it; otherwise from spending money, so it still counts.
    const pot =
      trip?.fundId && !cash && typeof r.amount === "number" && (await fundCanPay(supabase, trip.fundId, r.amount, null)).ok ? trip.fundId : null;
    const raw = {
      name: r.name,
      date: r.date,
      category: typeof r.categoryId === "string" ? { id: r.categoryId } : null,
      fundId: pot,
      accountLabel: "",
      notes: "",
      ...(place === "home" ? { trip: "none" } : trip ? { trip: trip.id } : {}),
      ...(cash ? { paidWith: "cash", cash: { currency: r.currency, amount: r.amount } } : { amountPence: r.amount }),
    };
    const result = await saveChecked(null, raw);
    if ("error" in result) {
      if (ids.length > 0) revalidatePath("/", "layout");
      return { error: result.error, index, saved: index };
    }
    ids.push(result.id);
  }
  revalidatePath("/", "layout");
  return { ids, tripId };
}
