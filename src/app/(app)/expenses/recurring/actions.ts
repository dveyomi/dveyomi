"use server";

import { localizeError } from "@/i18n/errors";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Frequency, IsoDate } from "@/lib/calc";
import {
  acceptDetection,
  addEarly,
  cancelRule,
  changePrice,
  confirmOccurrence,
  createRule,
  deleteRule,
  dismissDetection,
  NextAlreadyAddedError,
  NotRecurringError,
  pauseRule,
  RecurringChangedError,
  resumeRule,
  RuleNotFoundError,
  skipDate,
  skipNext,
  saveRule,
  undoDismissDetection,
  undoMakeRecurring,
} from "@/lib/data/recurring";
import type { Db } from "@/lib/data/types";
import { createClient, getUserId } from "@/lib/supabase/server";
import { getNow, getTimeZone, getToday } from "@/lib/today";
import { isId } from "@/lib/validation/budgetEdit";
import type { Messages } from "@/i18n/messages";
import { getServerI18n } from "@/i18n/server";
import { amountRequiredError, isAmount, MAX_NAME_LENGTH } from "@/lib/validation/common";
import { isFrequency, isIsoDate } from "@/lib/validation/expense";

/**
 * The recurring payments list's actions, the Expenses tab's detection cards
 * and "Mark as checked". Every input is untrusted; RLS keeps each change to
 * the signed-in user's own rows. Once a change has been tried the pages are
 * refreshed (a refused one may have added payments already due), and the
 * caller stays where it is.
 */

export type RecurringActionResult = { error?: string; field?: "amount" | "from" | "name" | "next"; ruleId?: string };

const NOT_RECOGNISED = async () => ({ error: (await getServerI18n()).m.recurring.notRecognised });
const known = async (e: unknown): Promise<string | null> =>
  e instanceof RuleNotFoundError || e instanceof RecurringChangedError || e instanceof NotRecurringError ? localizeError(e, await getServerI18n()) : null;

/** Signs in, runs `change` with the user's client and today, and turns failures into words. */
async function run(
  what: keyof Messages["actions"]["what"],
  change: (db: Db, today: IsoDate) => Promise<unknown>,
  keep?: (result: unknown) => RecurringActionResult,
  /** Errors the caller turns into words itself (thrown on). */
  passOn: (new () => Error)[] = [],
): Promise<RecurringActionResult> {
  let done: RecurringActionResult = {};
  let tried = false;
  try {
    const [db, today] = await Promise.all([createClient(), getToday()]);
    tried = true;
    const result = await change(db, today);
    if (keep) done = keep(result);
  } catch (e) {
    if (passOn.some((k) => e instanceof k)) throw e;
    const message = await known(e);
    if (message) return { error: message };
    console.error(`recurring: ${what} failed`, e);
    const { m } = await getServerI18n();
    return { error: m.actions.failed(m.actions.what[what]) };
  } finally {
    // Refreshed even when refused: a change may have added payments already due before it was refused.
    if (tried) revalidatePath("/", "layout");
  }
  return done;
}

async function signedIn() {
  if (!(await getUserId())) redirect("/login");
}

/** Pause until `until` (a date after today): payments already due are added first, then nothing before `until`. */
export async function pauseAction(id: unknown, until: unknown): Promise<RecurringActionResult> {
  await signedIn();
  if (!isId(id)) return await NOT_RECOGNISED();
  const today = await getToday();
  if (!isIsoDate(until) || until <= today) return { error: (await getServerI18n()).m.recurring.chooseAfterToday };
  const [zone, now] = await Promise.all([getTimeZone(), getNow()]);
  return run("pause", (db) => pauseRule(db, id, until, zone, now));
}

export async function resumeAction(id: unknown): Promise<RecurringActionResult> {
  await signedIn();
  if (!isId(id)) return await NOT_RECOGNISED();
  return run("resume", (db) => resumeRule(db, id));
}

export async function skipNextAction(id: unknown): Promise<RecurringActionResult> {
  await signedIn();
  if (!isId(id)) return await NOT_RECOGNISED();
  const [zone, now] = await Promise.all([getTimeZone(), getNow()]);
  return run("skip", (db) => skipNext(db, id, zone, now));
}

/** A rule id and a date from today on, or the words to show. */
async function ruleAndDate(id: unknown, date: unknown): Promise<{ error: string } | null> {
  if (!isId(id)) return await NOT_RECOGNISED();
  if (!isIsoDate(date)) return await NOT_RECOGNISED();
  if (date < (await getToday())) return { error: (await getServerI18n()).m.recurring.datePassed };
  return null;
}

/** "Skip this month" on a day ahead: skips that one date. */
export async function skipDateAction(id: unknown, date: unknown): Promise<RecurringActionResult> {
  await signedIn();
  const bad = await ruleAndDate(id, date);
  if (bad) return bad;
  return run("skipDate", (db) => skipDate(db, id as string, date as IsoDate));
}

/** "Add it now" on a day ahead: adds it today and skips that date. */
export async function addEarlyAction(id: unknown, date: unknown): Promise<RecurringActionResult> {
  await signedIn();
  const bad = await ruleAndDate(id, date);
  if (bad) return bad;
  return run("addEarly", (db, today) => addEarly(db, id as string, date as IsoDate, today));
}

/** Cancel: it ends today; payments already added stay. */
export async function cancelAction(id: unknown): Promise<RecurringActionResult> {
  await signedIn();
  if (!isId(id)) return await NOT_RECOGNISED();
  return run("cancel", (db, today) => cancelRule(db, id, today));
}

/** Change amount: `amountPence` (1p to £10m) from `from` (today or later; past payments keep theirs) on. */
export async function changeAmountAction(id: unknown, from: unknown, amountPence: unknown): Promise<RecurringActionResult> {
  await signedIn();
  if (!isId(id)) return await NOT_RECOGNISED();
  const i18n = await getServerI18n();
  if (!isAmount(amountPence, 1, i18n.currency)) return { error: amountRequiredError(i18n), field: "amount" };
  if (!isIsoDate(from)) return { error: i18n.m.recurring.fromDate, field: "from" };
  if (from < (await getToday())) return { error: i18n.m.recurring.changeFromPast, field: "from" };
  return run("changeAmount", (db) => changePrice(db, id, from, amountPence));
}

/** "Mark as checked" on an auto-added payment. */
export async function confirmOccurrenceAction(txnId: unknown): Promise<RecurringActionResult> {
  await signedIn();
  if (!isId(txnId)) return { error: (await getServerI18n()).m.actions.expenseNotRecognised };
  return run("markChecked", (db) => confirmOccurrence(db, txnId));
}

const isNameKey = (v: unknown): v is string => typeof v === "string" && v.length >= 1 && v.length <= 100;

/** "Yes, repeat it" on a detection card. */
export async function acceptDetectionAction(nameKey: unknown): Promise<RecurringActionResult> {
  await signedIn();
  if (!isNameKey(nameKey)) return await NOT_RECOGNISED();
  return run("makeRecurring", (db, today) => acceptDetection(db, nameKey, today), (ruleId) => ({ ruleId: ruleId as string }));
}

/** "No" on a detection card: never suggested again. */
export async function dismissDetectionAction(nameKey: unknown): Promise<RecurringActionResult> {
  await signedIn();
  if (!isNameKey(nameKey)) return await NOT_RECOGNISED();
  return run("saveAnswer", (db) => dismissDetection(db, nameKey));
}

/** Undo on the "now a recurring payment" toast (E6y): the expenses are one-offs again and the card comes back. */
export async function undoMakeRecurringAction(ruleId: unknown): Promise<RecurringActionResult> {
  await signedIn();
  if (!isId(ruleId)) return await NOT_RECOGNISED();
  return run("undo", (db) => undoMakeRecurring(db, ruleId));
}

/** Undo on the "we won't ask again" toast (E6n): the answer is forgotten and the card comes back. */
export async function undoDismissDetectionAction(nameKey: unknown): Promise<RecurringActionResult> {
  await signedIn();
  if (!isNameKey(nameKey)) return await NOT_RECOGNISED();
  return run("undo", (db) => undoDismissDetection(db, nameKey));
}

const isOptionalId = (v: unknown): v is string | null => v === null || isId(v);

type PaymentFields = { name: string; amountPence: number; categoryId: string; fundId: string | null; debtId: string | null; frequency: Frequency; nextDate: IsoDate };

/** A payment screen's fields (E7, E8), checked; or the words to show, by field where one is to blame. */
async function paymentFields(raw: unknown): Promise<{ ok: PaymentFields } | { error: RecurringActionResult }> {
  const i18n = await getServerI18n();
  const f = (raw ?? {}) as Record<string, unknown>;
  const name = typeof f.name === "string" ? f.name.trim() : "";
  if (!name) return { error: { error: i18n.m.recurring.form.nameRequired, field: "name" } };
  if (name.length > MAX_NAME_LENGTH) return { error: { error: i18n.m.recurring.form.nameTooLong(MAX_NAME_LENGTH), field: "name" } };
  if (!isAmount(f.amountPence, 1, i18n.currency)) return { error: { error: amountRequiredError(i18n), field: "amount" } };
  if (!isIsoDate(f.nextDate) || f.nextDate < (await getToday())) return { error: { error: i18n.m.recurring.form.nextFromToday, field: "next" } };
  if (!isFrequency(f.frequency) || !isId(f.categoryId) || !isOptionalId(f.fundId ?? null) || !isOptionalId(f.debtId ?? null)) {
    return { error: { error: i18n.m.recurring.notRecognised } };
  }
  return {
    ok: {
      name,
      amountPence: f.amountPence,
      categoryId: f.categoryId,
      fundId: (f.fundId as string | null) ?? null,
      debtId: (f.debtId as string | null) ?? null,
      frequency: f.frequency,
      nextDate: f.nextDate,
    },
  };
}

/** Save on a payment's screen (E7). */
export async function saveRuleAction(id: unknown, fields: unknown): Promise<RecurringActionResult> {
  await signedIn();
  if (!isId(id)) return await NOT_RECOGNISED();
  const checked = await paymentFields(fields);
  if ("error" in checked) return checked.error;
  const [timezone, now] = await Promise.all([getTimeZone(), getNow()]);
  try {
    return await run("savePayment", (db, today) => saveRule(db, { id, today, timezone, now, ...checked.ok }), () => ({}), [NextAlreadyAddedError]);
  } catch (e) {
    if (e instanceof NextAlreadyAddedError) return { error: (await getServerI18n()).m.recurring.form.nextAlreadyAdded, field: "next" };
    throw e;
  }
}

/** Delete on a payment's screen (E7): removed if it never added a payment, else ended; past payments stay. */
export async function deleteRuleAction(id: unknown): Promise<RecurringActionResult> {
  await signedIn();
  if (!isId(id)) return await NOT_RECOGNISED();
  return run("deletePayment", (db, today) => deleteRule(db, id, today));
}

/** Add payment (E8): a new recurring payment whose first payment is the next payment chosen. */
export async function createRuleAction(fields: unknown): Promise<RecurringActionResult> {
  await signedIn();
  const checked = await paymentFields(fields);
  if ("error" in checked) return checked.error;
  const { name, amountPence, categoryId, fundId, frequency, nextDate } = checked.ok;
  return run("addPayment", (db) => createRule(db, { name, categoryId, fundId, frequency, anchorDate: nextDate, amountPence }), () => ({}));
}
