"use server";

import { localizeError } from "@/i18n/errors";
import { getServerI18n } from "@/i18n/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { NoBudgetError } from "@/lib/data/budgetEdit";
import { FundNameTakenError, FundNotFoundError, FundShortError } from "@/lib/data/funds";
import {
  AlreadyReviewedError,
  dismissUnassignedNudge,
  LeftoverChangedError,
  OverspendChoiceError,
  PeriodNotEndedError,
  RaiseRefusedError,
  raiseBudget,
  recordLeftover,
  recordLeftoverSplit,
  ReviewNotFoundError,
  SplitChoiceError,
  undoLeftover,
  UndoRefusedError,
} from "@/lib/data/review";
import { createClient, getUserId } from "@/lib/supabase/server";
import { getToday } from "@/lib/today";
import { isId } from "@/lib/validation/budgetEdit";
import { validateLeftoverChoice, validateRaise, validateSplit } from "@/lib/validation/review";

/** The period-end review's actions. Inputs are untrusted: checked here; figures are worked out on the server. */

const FAILED = async () => ({ error: (await getServerI18n()).m.checks.failed });

/**
 * Records where an ended period's leftover goes, or where its overspend
 * comes from (or, with neither, that it was reviewed), then shows it done with Undo (D9c). The amount is never
 * taken from the browser: recordLeftover works it out from the stored figures.
 */
export async function recordLeftoverAction(periodId: unknown, rawChoice: unknown): Promise<{ error: string }> {
  if (!(await getUserId())) redirect("/login");
  if (!isId(periodId)) return { error: (await getServerI18n()).m.checks.budgetNotFound };
  const checked = validateLeftoverChoice(rawChoice);
  if (!checked.ok) return { error: checked.error };
  try {
    await recordLeftover(await createClient(), await getToday(), periodId, checked.choice);
  } catch (e) {
    if (e instanceof FundShortError) {
      const { m, fmt } = await getServerI18n();
      return { error: m.errors.fundShort(e.fundName, fmt.money(Math.max(0, e.balancePence))) };
    }
    if (
      e instanceof AlreadyReviewedError ||
      e instanceof PeriodNotEndedError ||
      e instanceof ReviewNotFoundError ||
      e instanceof LeftoverChangedError ||
      e instanceof FundNotFoundError ||
      e instanceof FundNameTakenError ||
      e instanceof OverspendChoiceError
    ) {
      return { error: localizeError(e, await getServerI18n()) };
    }
    console.error("recordLeftover failed", e);
    return await FAILED();
  }
  revalidatePath("/", "layout");
  redirect("/review?done=1");
}

/**
 * Splits the leftover across the next budget and funds (D9d), then opens the next budget (D8). The
 * parts must add up to the leftover worked out on the server, which must still be the total shown.
 */
export async function splitLeftoverAction(periodId: unknown, shownPence: unknown, rawParts: unknown): Promise<{ error: string }> {
  if (!(await getUserId())) redirect("/login");
  const i18n = await getServerI18n();
  if (!isId(periodId)) return { error: i18n.m.checks.budgetNotFound };
  const checked = validateSplit(shownPence, rawParts);
  if (!checked.ok) return { error: i18n.m.errors.splitChoice };
  try {
    await recordLeftoverSplit(await createClient(), await getToday(), periodId, checked.shownPence, checked.parts);
  } catch (e) {
    if (
      e instanceof SplitChoiceError ||
      e instanceof AlreadyReviewedError ||
      e instanceof PeriodNotEndedError ||
      e instanceof ReviewNotFoundError ||
      e instanceof LeftoverChangedError ||
      e instanceof FundNotFoundError
    ) {
      return { error: localizeError(e, i18n) };
    }
    console.error("recordLeftoverSplit failed", e);
    return await FAILED();
  }
  revalidatePath("/", "layout");
  redirect("/budget/edit?from=review");
}

/** Undo on D9c: puts every pound of the review back and shows the question again (D9). */
export async function undoLeftoverAction(periodId: unknown): Promise<{ error: string }> {
  if (!(await getUserId())) redirect("/login");
  const i18n = await getServerI18n();
  if (!isId(periodId)) return { error: i18n.m.checks.budgetNotFound };
  try {
    await undoLeftover(await createClient(), await getToday(), periodId);
  } catch (e) {
    if (e instanceof FundShortError) return { error: localizeError(e, i18n) };
    if (e instanceof UndoRefusedError) return { error: localizeError(e, i18n) };
    console.error("undoLeftover failed", e);
    return await FAILED();
  }
  revalidatePath("/", "layout");
  redirect("/review");
}

/** Raises a category's budget from the current period on (a review suggestion). */
export async function applyRaiseAction(categoryId: unknown, amountPence: unknown): Promise<{ error?: string }> {
  if (!(await getUserId())) redirect("/login");
  const checked = validateRaise(categoryId, amountPence, await getServerI18n());
  if (!checked.ok) return { error: checked.error };
  try {
    await raiseBudget(await createClient(), await getToday(), categoryId as string, amountPence as number);
  } catch (e) {
    if (e instanceof RaiseRefusedError) return { error: localizeError(e, await getServerI18n()) };
    if (e instanceof NoBudgetError) redirect("/onboarding");
    console.error("raiseBudget failed", e);
    return await FAILED();
  }
  revalidatePath("/", "layout");
  return {};
}

/** Hides the "Give every pound a job" nudge. */
export async function dismissNudgeAction(): Promise<void> {
  if (!(await getUserId())) redirect("/login");
  await dismissUnassignedNudge(await createClient());
  revalidatePath("/budget");
}
