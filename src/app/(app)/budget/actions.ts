"use server";

import { localizeError } from "@/i18n/errors";
import { getServerI18n } from "@/i18n/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { iconNames } from "@/components/ds/Icon";
import { CategoryInUseError, NameTakenError, deleteCategory, removeFromBudget, saveCategory } from "@/lib/data/budgetEdit";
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
    else if (categoryId) await removeFromBudget(supabase, today, id, "this");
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

/** Drops the category's allocation from the current period onward; its past spending keeps the category. */
export async function removeFromBudgetAction(categoryId: unknown): Promise<{ error: string } | undefined> {
  if (!(await getUserId())) redirect("/login");
  if (!isId(categoryId)) return await NOT_FOUND();
  try {
    await removeFromBudget(await createClient(), await getToday(), categoryId, "this");
  } catch (e) {
    console.error("removeFromBudget failed", e);
    return await FAILED();
  }
  revalidatePath("/budget", "layout");
}
