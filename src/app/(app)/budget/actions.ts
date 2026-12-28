"use server";

import { localizeError } from "@/i18n/errors";
import { getServerI18n } from "@/i18n/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { iconNames } from "@/components/ds/Icon";
import {
  BudgetChangedError,
  CategoryInUseError,
  NameTakenError,
  deleteCategory,
  markShortSeen,
  removeCategoryFromBudget,
  saveCategory,
  spentThisBudget,
  undoRemoveCategoryFromBudget,
  type RemovedFromBudget,
} from "@/lib/data/budgetEdit";
import { raiseBudget } from "@/lib/data/review";
import { createClient, getUserId } from "@/lib/supabase/server";
import { getToday } from "@/lib/today";
import { checkCategoryName, isId } from "@/lib/validation/budgetEdit";

const NOT_FOUND = async () => ({ error: (await getServerI18n()).m.checks.categoryNotFound });
const FAILED = async () => ({ error: (await getServerI18n()).m.checks.failed });

/** The ⋯ menu's actions on a category. Inputs are untrusted and checked here. */

/**
 * Creates (categoryId null) or edits a category's name, kind, icon, colour and Budget each period
 * (D4–D7). The amount applies to this budget and the ones after it; an edit with it cleared takes the
 * category out of this budget on. Then the budget opens, which shows the result (no toast: TS1, R131).
 */
export async function saveCategoryAction(categoryId: unknown, input: unknown): Promise<{ error: string } | undefined> {
  if (!(await getUserId())) redirect("/login");
  if (categoryId !== null && !isId(categoryId)) return await NOT_FOUND();
  const raw = (input ?? {}) as Record<string, unknown>;
  const checked = checkCategoryName(raw.name);
  if (!checked.ok) return { error: checked.error };
  const kind = raw.kind === "need" || raw.kind === "want" ? raw.kind : null;
  const icon = raw.icon === null || raw.icon === undefined ? null : iconNames.find((n) => n === raw.icon) ?? false;
  const colour = raw.colour === null || raw.colour === undefined ? null : /^[1-8]$/.test(String(raw.colour)) ? String(raw.colour) : false;
  const budget = raw.budgetPence ?? null;
  const budgetOk = budget === null || (typeof budget === "number" && Number.isInteger(budget) && budget >= 0 && budget <= 1_000_000_000);
  if (!kind || icon === false || colour === false || !budgetOk) return await FAILED();
  try {
    const [supabase, today] = await Promise.all([createClient(), getToday()]);
    const id = await saveCategory(supabase, categoryId, { name: checked.value, kind, icon, colour });
    if (typeof budget === "number" && budget > 0) await raiseBudget(supabase, today, id, budget);
    else if (categoryId) await removeOrKeep(supabase, today, id);
  } catch (e) {
    if (e instanceof NameTakenError) return { error: localizeError(e, await getServerI18n()) };
    console.error("saveCategory failed", e);
    return await FAILED();
  }
  revalidatePath("/budget", "layout");
  redirect("/budget");
}

/** Deletes a never-used category, then opens the budget. A used one can only be removed from the budget. */
export async function deleteCategoryAction(categoryId: unknown): Promise<{ error: string } | undefined> {
  if (!(await getUserId())) redirect("/login");
  if (!isId(categoryId)) return await NOT_FOUND();
  try {
    await deleteCategory(await createClient(), await getToday(), categoryId);
  } catch (e) {
    if (e instanceof CategoryInUseError) return { error: localizeError(e, await getServerI18n()) };
    console.error("deleteCategory failed", e);
    return await FAILED();
  }
  revalidatePath("/budget", "layout");
  redirect("/budget");
}

/** An edit with the budget cleared: out of this budget on (R138); one already out stays out. */
async function removeOrKeep(supabase: Awaited<ReturnType<typeof createClient>>, today: string, id: string): Promise<void> {
  try {
    await removeCategoryFromBudget(supabase, today, id);
  } catch (e) {
    if (!(e instanceof BudgetChangedError)) throw e;
  }
}

/**
 * Remove from budget (D2o → D1r, R138): the category leaves this budget and every later one; what it
 * spent still counts. Returns what Undo needs and what it spent this budget, for the toast.
 */
export async function removeCategoryFromBudgetAction(categoryId: unknown): Promise<{ removed: RemovedFromBudget; spentPence: number } | { error: string }> {
  if (!(await getUserId())) redirect("/login");
  if (!isId(categoryId)) return await NOT_FOUND();
  try {
    const [supabase, today] = await Promise.all([createClient(), getToday()]);
    const removed = await removeCategoryFromBudget(supabase, today, categoryId);
    const spentPence = await spentThisBudget(supabase, today, categoryId);
    revalidatePath("/budget", "layout");
    return { removed, spentPence };
  } catch (e) {
    if (e instanceof BudgetChangedError) return { error: localizeError(e, await getServerI18n()) };
    console.error("removeCategoryFromBudget failed", e);
    return await FAILED();
  }
}

const MAX_ALLOCATIONS = 100;

/** D1r's Undo: puts back exactly what Remove from budget took. The input is untrusted and checked here. */
export async function undoRemoveCategoryFromBudgetAction(raw: unknown): Promise<{ error: string } | undefined> {
  if (!(await getUserId())) redirect("/login");
  const removed = parseRemoved(raw);
  if (!removed) return await FAILED();
  try {
    await undoRemoveCategoryFromBudget(await createClient(), removed);
  } catch (e) {
    if (e instanceof BudgetChangedError) return { error: localizeError(e, await getServerI18n()) };
    console.error("undoRemoveCategoryFromBudget failed", e);
    return await FAILED();
  }
  revalidatePath("/budget", "layout");
}

function parseRemoved(raw: unknown): RemovedFromBudget | null {
  if (typeof raw !== "object" || raw === null) return null;
  const { categoryId, allocations } = raw as Record<string, unknown>;
  if (!isId(categoryId) || !Array.isArray(allocations) || allocations.length > MAX_ALLOCATIONS) return null;
  const out: RemovedFromBudget["allocations"] = [];
  for (const a of allocations as unknown[]) {
    if (typeof a !== "object" || a === null) return null;
    const { periodId, amountPence } = a as Record<string, unknown>;
    if (!isId(periodId) || typeof amountPence !== "number" || !Number.isSafeInteger(amountPence) || amountPence < 0 || amountPence > 1_000_000_000) return null;
    out.push({ periodId, amountPence });
  }
  return { categoryId, allocations: out };
}

/**
 * The starts-short roll has played (R113): marks the budget containing today, once, so it never
 * replays on another device or after a reload. A failure only means it may play again.
 */
export async function markShortSeenAction(): Promise<void> {
  if (!(await getUserId())) return;
  try {
    await markShortSeen(await createClient(), await getToday());
  } catch (e) {
    console.error("markShortSeen failed", e);
  }
}
