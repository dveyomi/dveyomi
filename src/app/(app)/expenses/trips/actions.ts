"use server";

import { localizeError } from "@/i18n/errors";
import { getServerI18n } from "@/i18n/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { MissingReferenceError, TransactionNotFoundError } from "@/lib/data/transactions";
import { FundNotFoundError, SameFundError } from "@/lib/data/funds";
import { getToday } from "@/lib/today";
import {
  addTripCost,
  addTripStop,
  convertFundToTrip,
  createTrip,
  deleteTripCost,
  deleteTripStop,
  answerTripCash,
  moveTripLeftover,
  tripCashCategory,
  undoTripCashAnswer,
  undoTripLeftover,
  deleteTrip,
  resetTripOverride,
  addPaidBefore,
  undoPaidBefore,
  TripNotFoundError,
  StopOverlapError,
  TripOverlapError,
  updateTrip,
  bookTripCost,
} from "@/lib/data/trips";
import { createClient, getUserId } from "@/lib/supabase/server";
import { isId } from "@/lib/validation/budgetEdit";
import { validateTrip, validateTripCost, validateTripStop, type TripField } from "@/lib/validation/trip";

/**
 * The trip screens' actions. Every input is untrusted: it is checked here, and
 * RLS and the composite foreign keys keep each change to the signed-in
 * user's own trips and expenses. A trip only labels expenses; none of these
 * changes a budget figure.
 */

export type TripActionResult = { error: string; field?: TripField } | void;
export type TripChangeResult = { error?: string };

async function signedIn() {
  if (!(await getUserId())) redirect("/login");
}

const known = async (e: unknown): Promise<string | null> =>
  e instanceof TripNotFoundError ||
  e instanceof TransactionNotFoundError ||
  e instanceof MissingReferenceError ||
  e instanceof FundNotFoundError ||
  e instanceof SameFundError
    ? localizeError(e, await getServerI18n())
    : null;

/** Creates a trip from the form, then opens it. An overlap is shown on the start date. */
export async function createTripAction(raw: unknown): Promise<TripActionResult> {
  await signedIn();
  const checked = validateTrip(raw, await getServerI18n());
  if (!checked.ok) return { error: checked.error, ...(checked.field ? { field: checked.field } : {}) };
  let id: string;
  try {
    id = await createTrip(await createClient(), checked.input);
  } catch (e) {
    if (e instanceof TripOverlapError) return { error: localizeError(e, await getServerI18n()), field: "startDate" };
    if (e instanceof StopOverlapError) return { error: localizeError(e, await getServerI18n()) };
    console.error("trips: create failed", e);
    return { error: (await getServerI18n()).m.actions.failed((await getServerI18n()).m.actions.what.createTrip) };
  }
  revalidatePath("/", "layout");
  redirect(`/expenses/trips/${id}`);
}

/** Saves the edit sheet. The page refreshes in place. */
export async function updateTripAction(id: unknown, raw: unknown): Promise<TripActionResult> {
  await signedIn();
  if (!isId(id)) return { error: (await getServerI18n()).m.actions.tripNotRecognised };
  const checked = validateTrip(raw, await getServerI18n());
  if (!checked.ok) return { error: checked.error, ...(checked.field ? { field: checked.field } : {}) };
  try {
    await updateTrip(await createClient(), id, checked.input);
  } catch (e) {
    if (e instanceof TripOverlapError) return { error: localizeError(e, await getServerI18n()), field: "startDate" };
    const message = await known(e);
    if (message) return { error: message };
    console.error("trips: update failed", e);
    return { error: (await getServerI18n()).m.actions.failed((await getServerI18n()).m.actions.what.saveTrip) };
  }
  revalidatePath("/", "layout");
}

/** Deletes a trip (its expenses stay), then goes back to the trips list. */
export async function deleteTripAction(id: unknown): Promise<TripChangeResult> {
  await signedIn();
  if (!isId(id)) return { error: (await getServerI18n()).m.actions.tripNotRecognised };
  try {
    await deleteTrip(await createClient(), id);
  } catch (e) {
    const message = await known(e);
    if (message) return { error: message };
    console.error("trips: delete failed", e);
    return { error: (await getServerI18n()).m.actions.failed((await getServerI18n()).m.actions.what.deleteTrip) };
  }
  revalidatePath("/", "layout");
  redirect("/expenses/trips");
}

async function change(what: string, run: () => Promise<void>): Promise<TripChangeResult> {
  try {
    await run();
  } catch (e) {
    const message = await known(e);
    if (message) return { error: message };
    console.error(`trips: ${what} failed`, e);
    return { error: (await getServerI18n()).m.actions.failed((await getServerI18n()).m.actions.what.changeTrip) };
  }
  revalidatePath("/", "layout");
  return {};
}

/** "Reset to automatic" / "Add back": the expense's date decides its trip again. */
export async function resetToAutomaticAction(txnId: unknown): Promise<TripChangeResult> {
  await signedIn();
  if (!isId(txnId)) return { error: (await getServerI18n()).m.actions.expenseNotRecognised };
  return change("reset", async () => resetTripOverride(await createClient(), txnId));
}

/** The ticked ids from H4-11: every one an id, at least one, at most a page of them. */
const tickedIds = (v: unknown): string[] | null => (Array.isArray(v) && v.length > 0 && v.length <= 300 && v.every(isId) ? v : null);

/** H4-11's "Add 2 to Taiwan": the ticked expenses from before the trip go on it (R139). */
export async function addPaidBeforeAction(tripId: unknown, txnIds: unknown): Promise<TripChangeResult & { added?: number }> {
  await signedIn();
  const { m } = await getServerI18n();
  if (!isId(tripId)) return { error: m.actions.tripNotRecognised };
  const ids = tickedIds(txnIds);
  if (!ids) return { error: m.actions.expenseNotRecognised };
  let added = 0;
  const result = await change("add paid before", async () => {
    added = await addPaidBefore(await createClient(), tripId, ids);
  });
  return result.error ? result : { added };
}

/** Undo on "2 expenses added to Taiwan": they come off the trip again; nothing is deleted. */
export async function undoPaidBeforeAction(tripId: unknown, txnIds: unknown): Promise<TripChangeResult> {
  await signedIn();
  const { m } = await getServerI18n();
  if (!isId(tripId)) return { error: m.actions.tripNotRecognised };
  const ids = tickedIds(txnIds);
  if (!ids) return { error: m.actions.expenseNotRecognised };
  return change("undo paid before", async () => {
    await undoPaidBefore(await createClient(), tripId, ids);
  });
}

/** "Add a cost" on a trip's plan (a known cost: flights, a stay…). */
export async function addTripCostAction(tripId: unknown, raw: unknown): Promise<TripChangeResult & { id?: string }> {
  await signedIn();
  const i18n = await getServerI18n();
  if (!isId(tripId)) return { error: i18n.m.tripChecks.missing };
  const checked = validateTripCost(raw, i18n);
  if (!checked.ok) return { error: checked.error };
  let id: string | undefined;
  const result = await change("add cost", async () => void (id = await addTripCost(await createClient(), tripId, checked.input)));
  // The id is for Undo on "Your plans changed" (H3-8).
  return result.error ? result : { id };
}

/** "Mark as booked" (H1-12, FX3): books the cost at its real price, paid by an expense it adds or links. */
export async function bookTripCostAction(costId: unknown, paidPence: unknown): Promise<TripChangeResult> {
  await signedIn();
  const i18n = await getServerI18n();
  if (!isId(costId)) return { error: i18n.m.tripChecks.missing };
  if (typeof paidPence !== "number" || !Number.isInteger(paidPence) || paidPence < 0 || paidPence > 1_000_000_000) return { error: i18n.m.tripChecks.costAmount };
  return change("book cost", async () => void (await bookTripCost(await createClient(), costId, paidPence, await getToday())));
}

/** Removes a known cost from a trip's plan. */
export async function removeTripCostAction(costId: unknown): Promise<TripChangeResult> {
  await signedIn();
  if (!isId(costId)) return { error: (await getServerI18n()).m.tripChecks.missing };
  return change("remove cost", async () => deleteTripCost(await createClient(), costId));
}

/** Adds a stop to a trip; dates outside the trip make it longer. */
export async function addTripStopAction(tripId: unknown, raw: unknown): Promise<TripChangeResult> {
  await signedIn();
  const i18n = await getServerI18n();
  if (!isId(tripId)) return { error: i18n.m.tripChecks.missing };
  const checked = validateTripStop(raw, i18n);
  if (!checked.ok) return { error: checked.error };
  try {
    await addTripStop(await createClient(), tripId, checked.input);
  } catch (e) {
    if (e instanceof TripOverlapError || e instanceof StopOverlapError) return { error: localizeError(e, i18n) };
    throw e;
  }
  revalidatePath("/expenses", "layout");
  return {};
}

/** Removes a stop from a trip (the trip's dates stay as they are). */
export async function removeTripStopAction(stopId: unknown): Promise<TripChangeResult> {
  await signedIn();
  if (!isId(stopId)) return { error: (await getServerI18n()).m.tripChecks.missing };
  return change("remove stop", async () => deleteTripStop(await createClient(), stopId));
}

/** After a trip (H4-2): everything left in its pot goes to a saving fund, or (null) back into this month's budget. Asked once. */
export async function moveTripLeftoverAction(tripId: unknown, toFundId: unknown): Promise<TripChangeResult> {
  await signedIn();
  if (!isId(tripId) || (toFundId !== null && !isId(toFundId))) return { error: (await getServerI18n()).m.tripChecks.missing };
  return change("leftover", async () => void (await moveTripLeftover(await createClient(), tripId, toFundId, await getToday())));
}

/** The toast's Undo (H4-3): the money back in the trip's pot. */
export async function undoTripLeftoverAction(tripId: unknown): Promise<TripChangeResult> {
  await signedIn();
  if (!isId(tripId)) return { error: (await getServerI18n()).m.tripChecks.missing };
  return change("undo leftover", async () => undoTripLeftover(await createClient(), tripId));
}

/**
 * What happened to the trip's leftover cash (H4-8). "I spent it" is one cash expense, named and filed
 * like the trip's own cash spending (the category it used most).
 */
export async function answerTripCashAction(tripId: unknown, currency: unknown, answer: unknown): Promise<TripChangeResult> {
  await signedIn();
  const i18n = await getServerI18n();
  if (!isId(tripId) || typeof currency !== "string" || !/^[A-Z]{3}$/.test(currency) || (answer !== "kept" && answer !== "exchanged" && answer !== "spent"))
    return { error: i18n.m.tripChecks.missing };
  return change("cash answer", async () => {
    const supabase = await createClient();
    const categoryId = answer === "spent" ? await tripCashCategory(supabase, tripId) : null;
    await answerTripCash(supabase, tripId, { currency, answer, categoryId, name: answer === "spent" ? i18n.m.tripEnd.cashSpentName : null }, await getToday());
  });
}

/** The toast's Undo (H4-3c): that currency's cash back as it was. */
export async function undoTripCashAnswerAction(tripId: unknown, currency: unknown): Promise<TripChangeResult> {
  await signedIn();
  if (!isId(tripId) || typeof currency !== "string" || !/^[A-Z]{3}$/.test(currency)) return { error: (await getServerI18n()).m.tripChecks.missing };
  return change("undo cash answer", async () => undoTripCashAnswer(await createClient(), tripId, currency));
}

/** "Turn into trip" (board 2e): the fund becomes the trip's money, then the trip opens. */
export async function convertFundToTripAction(raw: unknown): Promise<TripChangeResult> {
  await signedIn();
  const i18n = await getServerI18n();
  const r = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
  const ids = Array.isArray(r.transactionIds) ? r.transactionIds : null;
  const paid = Array.isArray(r.alreadyPaid) ? r.alreadyPaid : null;
  const costs = paid?.map((c) => validateTripCost({ name: (c as { name?: unknown }).name, plannedPence: (c as { amountPence?: unknown }).amountPence, paidPence: null, booked: false }, i18n));
  if (!isId(r.fundId) || !isId(r.tripId) || !ids || ids.length > 5000 || !ids.every(isId) || !costs || costs.length > 20) {
    return { error: i18n.m.tripChecks.missing };
  }
  const bad = costs.find((c) => !c.ok);
  if (bad && !bad.ok) return { error: bad.error };
  const alreadyPaid = costs.flatMap((c) => (c.ok ? [{ name: c.input.name, amountPence: c.input.plannedPence }] : []));
  const fundId = r.fundId;
  const tripId = r.tripId;
  const result = await change("convert fund", async () =>
    convertFundToTrip(await createClient(), { fundId, tripId, transactionIds: ids as string[], alreadyPaid }, await getToday()),
  );
  if (result.error) return result;
  redirect(`/expenses/trips/${tripId}`);
}
