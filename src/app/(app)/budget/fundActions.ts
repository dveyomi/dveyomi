"use server";

import { iconNames } from "@/components/ui/Icon";
import { localizeError } from "@/i18n/errors";
import { getServerI18n } from "@/i18n/server";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { PREF_COOKIE_OPTIONS } from "@/i18n/cookies";
import { KEPT_FUNDS_COOKIE, keptFunds } from "@/lib/keptFunds";
import { redirect } from "next/navigation";
import {
  FundChangeGoneError,
  FundInUseError,
  FundNameTakenError,
  FundNotEmptyError,
  FundNotFoundError,
  InsufficientFundsError,
  SameFundError,
  SavingsAlreadyMovedError,
  SplitTotalError,
  addMoneyToFund,
  undoAddMoneyToFund,
  undoFundChange,
  confirmSavingsSplit,
  createFund,
  deleteFund,
  moveBetweenFunds,
  updateFund,
  withdrawFromFund,
} from "@/lib/data/funds";
import { createClient, getUserId } from "@/lib/supabase/server";
import { getToday } from "@/lib/today";
import { isId } from "@/lib/validation/budgetEdit";
import {
  validateConfirmSplit,
  validateContribution,
  validateFund,
  validateFundMove,
  validateWithdrawal,
  type FundField,
  type FundMoveField,
  type MovementField,
} from "@/lib/validation/funds";

/** The Saving tab's actions. Inputs are untrusted: checked here, and RLS keeps every row to the signed-in user. */

const FAILED = async () => ({ error: (await getServerI18n()).m.checks.failed });
const UNKNOWN_FUND = async () => ({ error: (await getServerI18n()).m.checks.fundNotFound });

export type FundActionResult<F extends string = never> = { error?: string; field?: F };
/** A change with an Undo on its toast: the id undoFundChangeAction takes. */
export type UndoableResult<F extends string = never> = FundActionResult<F> & { undoId?: string };

/** Moves a period's waiting savings into funds ("Move your savings"), dated the user's today. */
export async function confirmSavingsAction(periodId: unknown, rawSplit: unknown): Promise<UndoableResult> {
  if (!(await getUserId())) redirect("/login");
  if (!isId(periodId)) return { error: (await getServerI18n()).m.checks.savingsNotRecognised };
  const checked = validateConfirmSplit(rawSplit, await getServerI18n());
  if (!checked.ok) return { error: checked.error };
  let undoId: string | null;
  try {
    undoId = await confirmSavingsSplit(await createClient(), periodId, checked.lines, await getToday());
  } catch (e) {
    if (
      e instanceof SplitTotalError ||
      e instanceof SavingsAlreadyMovedError ||
      e instanceof FundNotFoundError ||
      e instanceof FundNameTakenError
    ) {
      return { error: localizeError(e, await getServerI18n()) };
    }
    console.error("confirmSavingsSplit failed", e);
    return await FAILED();
  }
  revalidatePath("/", "layout");
  return undoId ? { undoId } : {};
}

/** Creates a fund (`fundId` null) or changes one's name, target and target date. */
export async function saveFundAction(fundId: unknown, raw: unknown): Promise<FundActionResult<FundField>> {
  if (!(await getUserId())) redirect("/login");
  if (fundId !== null && !isId(fundId)) return await UNKNOWN_FUND();
  const checked = validateFund(raw, await getServerI18n());
  if (!checked.ok) return { error: checked.error, ...(checked.field ? { field: checked.field } : {}) };
  if (checked.input.icon && !iconNames.some((n) => n === checked.input.icon)) return await FAILED();
  try {
    const supabase = await createClient();
    if (fundId === null) await createFund(supabase, checked.input);
    else await updateFund(supabase, fundId, checked.input);
  } catch (e) {
    if (e instanceof FundNameTakenError) return { error: localizeError(e, await getServerI18n()), field: "name" };
    if (e instanceof FundNotFoundError) return { error: localizeError(e, await getServerI18n()) };
    console.error("saveFund failed", e);
    return await FAILED();
  }
  revalidatePath("/", "layout");
  return {};
}

/**
 * Adds money to a fund. It came from this month's spending money ("spending",
 * which lowers Left to spend) or from money the user already had
 * ("elsewhere", fund-only).
 */
export async function addToFundAction(fundId: unknown, raw: unknown): Promise<FundActionResult<MovementField> & { id?: string }> {
  if (!(await getUserId())) redirect("/login");
  if (!isId(fundId)) return await UNKNOWN_FUND();
  const today = await getToday();
  const checked = validateContribution(raw, today, await getServerI18n());
  if (!checked.ok) return { error: checked.error, ...(checked.field ? { field: checked.field } : {}) };
  try {
    const id = await addMoneyToFund(await createClient(), today, fundId, checked.input, checked.source);
    revalidatePath("/", "layout");
    return { id };
  } catch (e) {
    if (e instanceof FundNotFoundError) return { error: localizeError(e, await getServerI18n()) };
    console.error("addToFund failed", e);
    return await FAILED();
  }
}

/** Undo on Add money's toast (R132, FA1): takes the money back out, and back into Left to spend if it came from there. */
export async function undoAddToFundAction(id: unknown): Promise<FundActionResult> {
  if (!(await getUserId())) redirect("/login");
  if (!isId(id)) return await FAILED();
  try {
    await undoAddMoneyToFund(await createClient(), id);
  } catch (e) {
    console.error("undoAddToFund failed", e);
    return await FAILED();
  }
  revalidatePath("/", "layout");
  return {};
}

/**
 * Takes money out of a fund: into this month's spending money ("spending",
 * which raises Left to spend) or just out ("out", fund-only). The balance is
 * checked in the same transaction.
 */
export async function withdrawFromFundAction(fundId: unknown, raw: unknown): Promise<UndoableResult<MovementField>> {
  if (!(await getUserId())) redirect("/login");
  if (!isId(fundId)) return await UNKNOWN_FUND();
  const today = await getToday();
  const checked = validateWithdrawal(raw, today, await getServerI18n());
  if (!checked.ok) return { error: checked.error, ...(checked.field ? { field: checked.field } : {}) };
  let undoId: string;
  try {
    undoId = await withdrawFromFund(await createClient(), today, fundId, checked.input, checked.destination);
  } catch (e) {
    if (e instanceof InsufficientFundsError) {
      const { m, fmt } = await getServerI18n();
      return { error: m.errors.withdrawTooMuch(fmt.money(e.balancePence)), field: "amount" };
    }
    if (e instanceof FundNotFoundError) return { error: localizeError(e, await getServerI18n()) };
    console.error("withdrawFromFund failed", e);
    return await FAILED();
  }
  revalidatePath("/", "layout");
  return { undoId };
}

/** Moves money from one fund to another. Fund-only: the budget is untouched. */
export async function moveBetweenFundsAction(fromId: unknown, toId: unknown, raw: unknown): Promise<UndoableResult<FundMoveField>> {
  if (!(await getUserId())) redirect("/login");
  if (!isId(fromId) || !isId(toId)) return await UNKNOWN_FUND();
  const checked = validateFundMove(raw, await getToday(), await getServerI18n());
  if (!checked.ok) return { error: checked.error, ...(checked.field ? { field: checked.field } : {}) };
  let undoId: string;
  try {
    undoId = await moveBetweenFunds(await createClient(), fromId, toId, checked.input);
  } catch (e) {
    if (e instanceof InsufficientFundsError) {
      const { m, fmt } = await getServerI18n();
      return { error: m.errors.moveTooMuch(fmt.money(e.balancePence)), field: "amount" };
    }
    if (e instanceof SameFundError) return { error: localizeError(e, await getServerI18n()), field: "to" };
    if (e instanceof FundNotFoundError) return { error: localizeError(e, await getServerI18n()) };
    console.error("moveBetweenFunds failed", e);
    return await FAILED();
  }
  revalidatePath("/", "layout");
  return { undoId };
}

/** Undo on a withdrawal's, a move's or Move to funds' toast (0041): the money goes back where it was. */
export async function undoFundChangeAction(id: unknown): Promise<FundActionResult> {
  if (!(await getUserId())) redirect("/login");
  if (!isId(id)) return await FAILED();
  try {
    await undoFundChange(await createClient(), id);
  } catch (e) {
    if (e instanceof FundChangeGoneError) return { error: localizeError(e, await getServerI18n()) };
    console.error("undoFundChange failed", e);
    return await FAILED();
  }
  revalidatePath("/", "layout");
  return {};
}

/** Delete fund (F2): an empty saving fund only; one whose history other rows need stays. */
export async function deleteFundAction(id: unknown): Promise<FundActionResult> {
  if (!(await getUserId())) redirect("/login");
  if (!isId(id)) return await UNKNOWN_FUND();
  try {
    await deleteFund(await createClient(), await getToday(), id);
  } catch (e) {
    if (e instanceof FundNotEmptyError || e instanceof FundInUseError || e instanceof FundNotFoundError)
      return { error: localizeError(e, await getServerI18n()) };
    console.error("deleteFund failed", e);
    return await FAILED();
  }
  revalidatePath("/", "layout");
  return {};
}

/** T1f's Keep as a fund (or ✕): never ask about this fund again on this browser. */
export async function keepFundAction(id: unknown): Promise<FundActionResult> {
  if (!isId(id)) return {};
  const store = await cookies();
  const kept = keptFunds(store.get(KEPT_FUNDS_COOKIE)?.value);
  kept.add(id);
  store.set(KEPT_FUNDS_COOKIE, [...kept].slice(-40).join("."), PREF_COOKIE_OPTIONS);
  return {};
}
