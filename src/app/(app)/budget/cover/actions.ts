"use server";

import { getServerI18n } from "@/i18n/server";
import { localizeError } from "@/i18n/errors";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { CategoryShortError, CoverChangedError, coverOverspend, type CoverPart } from "@/lib/data/cover";
import { FundNotFoundError, InsufficientFundsError } from "@/lib/data/funds";
import { createClient, getUserId } from "@/lib/supabase/server";
import { getToday } from "@/lib/today";
import { isId } from "@/lib/validation/budgetEdit";

const MAX_PARTS = 40;

/**
 * D13 Move £84.20: money left in other categories and savings in funds go to the categories that
 * went over, in one transaction (cover_overspend), then the budget opens. The input is untrusted:
 * 1 to 40 distinct sources, each one category or one fund, with a whole number of pence above zero.
 */
export async function coverOverspendAction(raw: unknown): Promise<{ error: string }> {
  if (!(await getUserId())) redirect("/login");
  const i18n = await getServerI18n();
  const parts = parse(raw);
  if (!parts) return { error: i18n.m.checks.missing };

  try {
    await coverOverspend(await createClient(), await getToday(), parts);
  } catch (e) {
    if (e instanceof InsufficientFundsError) return { error: i18n.m.errors.withdrawTooMuch(i18n.fmt.money(e.balancePence)) };
    if (e instanceof CategoryShortError) return { error: i18n.m.budget.categoryShort(i18n.fmt.money(e.leftPence)) };
    if (e instanceof CoverChangedError) return { error: i18n.m.budget.coverChanged };
    if (e instanceof FundNotFoundError) return { error: localizeError(e, i18n) };
    console.error("coverOverspend failed", e);
    return { error: i18n.m.checks.failed };
  }
  revalidatePath("/", "layout");
  redirect("/budget");
}

function parse(raw: unknown): CoverPart[] | null {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_PARTS) return null;
  const seen = new Set<string>();
  const parts: CoverPart[] = [];
  for (const p of raw as unknown[]) {
    if (typeof p !== "object" || p === null) return null;
    const { categoryId, fundId, amountPence } = p as Record<string, unknown>;
    const id = categoryId ?? fundId;
    if ((categoryId === undefined) === (fundId === undefined) || !isId(id) || seen.has(id)) return null;
    if (typeof amountPence !== "number" || !Number.isSafeInteger(amountPence) || amountPence < 1 || amountPence > 1_000_000_000) return null;
    seen.add(id);
    parts.push(categoryId !== undefined ? { categoryId: id, amountPence } : { fundId: id, amountPence });
  }
  return parts;
}
