"use server";

import { localizeError } from "@/i18n/errors";
import { getServerI18n } from "@/i18n/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { iconNames } from "@/components/ui/Icon";
import { CategoryInUseError, NameTakenError, deleteCategory, removeFromBudget, saveCategory } from "@/lib/data/budgetEdit";
import { createClient, getUserId } from "@/lib/supabase/server";
import { getToday } from "@/lib/today";
import { checkCategoryName, isId } from "@/lib/validation/budgetEdit";

const NOT_FOUND = async () => ({ error: (await getServerI18n()).m.checks.categoryNotFound });
const FAILED = async () => ({ error: (await getServerI18n()).m.checks.failed });

/** The ⋯ menu's actions on a category. Inputs are untrusted and checked here. */

/**
 * Creates (categoryId null) or edits a category's name, kind, icon and colour.
 * A new one then opens Edit budget on it, to give it an amount; an edit goes back to the category.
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
  if (!kind || icon === false || colour === false) return await FAILED();
  let id: string;
  try {
    id = await saveCategory(await createClient(), categoryId, { name: checked.value, kind, icon, colour });
  } catch (e) {
    if (e instanceof NameTakenError) return { error: localizeError(e, await getServerI18n()) };
    console.error("saveCategory failed", e);
    return await FAILED();
  }
  revalidatePath("/budget", "layout");
  redirect(categoryId ? `/budget/${id}` : `/budget/edit?category=${id}`);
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
  redirect("/budget?deleted=1");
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
