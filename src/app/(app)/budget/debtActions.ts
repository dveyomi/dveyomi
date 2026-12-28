"use server";

import { iconNames } from "@/components/ds/Icon";
import { localizeError } from "@/i18n/errors";
import { getServerI18n } from "@/i18n/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { adjustDebt, createDebt, DebtNameTakenError, DebtNotFoundError, deleteDebt, setDebtRule, updateDebt } from "@/lib/data/debts";
import { createClient, getUserId } from "@/lib/supabase/server";
import { isId } from "@/lib/validation/budgetEdit";
import { validateDebt, validateLeft, type DebtField } from "@/lib/validation/debts";

/** The Debts tab's actions. Inputs are untrusted: checked here, and RLS keeps every row to the signed-in user. */

export type DebtActionResult = { error?: string; field?: DebtField };

const FAILED = async (): Promise<DebtActionResult> => ({ error: (await getServerI18n()).m.checks.failed });
const UNKNOWN = async (): Promise<DebtActionResult> => ({ error: (await getServerI18n()).m.errors.debtNotFound });

async function known(e: unknown, what: string): Promise<DebtActionResult> {
  if (e instanceof DebtNameTakenError) return { error: localizeError(e, await getServerI18n()), field: "name" };
  if (e instanceof DebtNotFoundError) return { error: localizeError(e, await getServerI18n()) };
  console.error(`${what} failed`, e);
  return FAILED();
}

/** Adds a debt (`debtId` null) or saves its details; `ruleId` (G5's Recurring payment) links one, null unlinks. */
export async function saveDebtAction(debtId: unknown, raw: unknown): Promise<DebtActionResult> {
  if (!(await getUserId())) redirect("/login");
  if (debtId !== null && !isId(debtId)) return UNKNOWN();
  const ruleId = typeof raw === "object" && raw !== null && "ruleId" in raw ? (raw as { ruleId: unknown }).ruleId : undefined;
  if (ruleId !== undefined && ruleId !== null && !isId(ruleId)) return FAILED();
  const checked = validateDebt(raw, await getServerI18n());
  if (!checked.ok) return { error: checked.error, ...(checked.field ? { field: checked.field } : {}) };
  if (checked.input.icon && !iconNames.some((n) => n === checked.input.icon)) return FAILED();
  try {
    const supabase = await createClient();
    const id = debtId === null ? await createDebt(supabase, checked.input) : (await updateDebt(supabase, debtId, checked.input), debtId);
    if (ruleId !== undefined) await setDebtRule(supabase, id, ruleId);
  } catch (e) {
    return known(e, "saveDebt");
  }
  revalidatePath("/", "layout");
  return {};
}

/** Adjust balance: what is left to pay now. */
export async function adjustDebtAction(debtId: unknown, leftPence: unknown): Promise<DebtActionResult> {
  if (!(await getUserId())) redirect("/login");
  if (!isId(debtId)) return UNKNOWN();
  const checked = validateLeft(leftPence, await getServerI18n());
  if (!checked.ok) return { error: checked.error, field: "owed" };
  try {
    await adjustDebt(await createClient(), debtId, checked.leftPence);
  } catch (e) {
    return known(e, "adjustDebt");
  }
  revalidatePath("/", "layout");
  return {};
}

/** Deletes a debt; its payments stay as expenses. */
export async function deleteDebtAction(debtId: unknown): Promise<DebtActionResult> {
  if (!(await getUserId())) redirect("/login");
  if (!isId(debtId)) return UNKNOWN();
  try {
    await deleteDebt(await createClient(), debtId);
  } catch (e) {
    return known(e, "deleteDebt");
  }
  revalidatePath("/", "layout");
  return {};
}
