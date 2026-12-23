"use server";

import { localizeError } from "@/i18n/errors";
import { getServerI18n } from "@/i18n/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  closeCash,
  deleteCashWithdrawal,
  loadWithdrawal,
  NoCashLeftError,
  saveCashWithdrawal,
  WithdrawalNotFoundError,
  WithdrawalUsedError,
} from "@/lib/data/cash";
import { fundCanPay } from "@/lib/data/funds";
import { MissingReferenceError } from "@/lib/data/transactions";
import { createClient, getUserId } from "@/lib/supabase/server";
import { getToday } from "@/lib/today";
import { isId } from "@/lib/validation/budgetEdit";
import { validateCloseCash, validateWithdrawal, type CloseCashField, type WithdrawalField } from "@/lib/validation/cash";

/**
 * The Cash screen's actions. Every input is untrusted: it is checked here, and
 * RLS and the database functions keep each change to the signed-in user's own
 * cash. Taking cash out never changes a budget; settling leftover cash adds an
 * expense only when cash was spent or lost.
 */

export type WithdrawalActionResult = { error: string; field?: WithdrawalField } | void;
export type CloseCashActionResult = { error: string; field?: CloseCashField } | void;

async function signedIn() {
  if (!(await getUserId())) redirect("/login");
}

const known = (e: unknown) =>
  e instanceof WithdrawalUsedError || e instanceof WithdrawalNotFoundError || e instanceof NoCashLeftError || e instanceof MissingReferenceError;

/** Saves a new or edited withdrawal, then goes back to Cash. */
export async function saveWithdrawalAction(id: unknown, raw: unknown): Promise<WithdrawalActionResult> {
  await signedIn();
  const i18n = await getServerI18n();
  if (id !== null && !isId(id)) return { error: i18n.m.actions.withdrawalNotRecognised };
  const checked = validateWithdrawal(raw, i18n.currency, i18n);
  if (!checked.ok) return { error: checked.error, ...(checked.field ? { field: checked.field } : {}) };
  try {
    const supabase = await createClient();
    // From a trip's pot only if it holds the pounds; an edit that keeps the pot it came from isn't re-checked.
    const { fundId, homeAmount } = checked.input;
    if (fundId && (id === null || (await loadWithdrawal(supabase, id as string))?.fundId !== fundId)) {
      const pot = await fundCanPay(supabase, fundId, homeAmount, null);
      if (!pot.ok) return { error: i18n.m.cash.fundShort(pot.name, i18n.fmt.money(Math.max(pot.balancePence, 0))) };
    }
    await saveCashWithdrawal(supabase, id, checked.input);
  } catch (e) {
    if (known(e)) return { error: localizeError(e, i18n) };
    console.error("cash: save withdrawal failed", e);
    return { error: i18n.m.actions.failed(i18n.m.actions.what.saveWithdrawal) };
  }
  revalidatePath("/", "layout");
  redirect("/expenses/cash");
}

/** Deletes a withdrawal none of whose cash is spent, then goes back to Cash. */
export async function deleteWithdrawalAction(id: unknown): Promise<{ error?: string }> {
  await signedIn();
  const i18n = await getServerI18n();
  if (!isId(id)) return { error: i18n.m.actions.withdrawalNotRecognised };
  try {
    await deleteCashWithdrawal(await createClient(), id);
  } catch (e) {
    if (known(e)) return { error: localizeError(e, i18n) };
    console.error("cash: delete withdrawal failed", e);
    return { error: i18n.m.actions.failed(i18n.m.actions.what.deleteWithdrawal) };
  }
  revalidatePath("/", "layout");
  redirect("/expenses/cash");
}

/** Settles a currency's leftover cash: spent but not logged, or exchanged back. The page refreshes in place. */
export async function closeCashAction(raw: unknown): Promise<CloseCashActionResult> {
  await signedIn();
  const i18n = await getServerI18n();
  const checked = validateCloseCash(raw, i18n);
  if (!checked.ok) return { error: checked.error, ...(checked.field ? { field: checked.field } : {}) };
  const { input } = checked;
  try {
    await closeCash(await createClient(), {
      ...input,
      today: await getToday(),
      name: input.how === "spent" ? i18n.m.cash.spentName : i18n.m.cash.exchangeName,
    });
  } catch (e) {
    if (known(e)) return { error: localizeError(e, i18n) };
    console.error("cash: close failed", e);
    return { error: i18n.m.actions.failed(i18n.m.actions.what.closeCash) };
  }
  revalidatePath("/", "layout");
}
