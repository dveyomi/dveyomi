"use server";

import { getServerI18n } from "@/i18n/server";
import { localizeError } from "@/i18n/errors";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { FundNotFoundError, InsufficientFundsError, withdrawFromFund } from "@/lib/data/funds";
import { createClient, getUserId } from "@/lib/supabase/server";
import { getToday } from "@/lib/today";
import { isId } from "@/lib/validation/budgetEdit";

const MAX_PARTS = 20;

/**
 * D13 Move £84.20: takes each fund's share out into this budget's spending money (withdraw_from_fund
 * "spending", as a fund's Withdraw does), dated today, then opens the budget. The input is untrusted:
 * 1 to 20 distinct funds, each with a whole number of pence above zero. Each withdrawal checks its
 * fund's balance in its own transaction, so a short fund stops the rest.
 */
export async function coverOverspendAction(raw: unknown): Promise<{ error: string }> {
  if (!(await getUserId())) redirect("/login");
  const i18n = await getServerI18n();
  const parts = parse(raw);
  if (!parts) return { error: i18n.m.checks.missing };

  const [supabase, today] = await Promise.all([createClient(), getToday()]);
  let moved = 0;
  try {
    for (const p of parts) {
      await withdrawFromFund(supabase, today, p.fundId, { kind: "withdrawal", amountPence: p.amountPence, date: today, note: null }, "spending");
      moved += p.amountPence;
    }
  } catch (e) {
    revalidatePath("/", "layout");
    const why =
      e instanceof InsufficientFundsError
        ? i18n.m.errors.withdrawTooMuch(i18n.fmt.money(e.balancePence))
        : e instanceof FundNotFoundError
          ? localizeError(e, i18n)
          : (console.error("coverOverspend failed", e), i18n.m.checks.failed);
    // Each fund's share is its own transaction: say what already moved, so nothing looks lost.
    return { error: moved > 0 ? `${why} ${i18n.m.budget.coverPartly(i18n.fmt.money(moved))}` : why };
  }
  revalidatePath("/", "layout");
  redirect("/budget");
}

function parse(raw: unknown): { fundId: string; amountPence: number }[] | null {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_PARTS) return null;
  const seen = new Set<string>();
  const parts: { fundId: string; amountPence: number }[] = [];
  for (const p of raw as unknown[]) {
    if (typeof p !== "object" || p === null) return null;
    const { fundId, amountPence } = p as Record<string, unknown>;
    if (!isId(fundId) || seen.has(fundId)) return null;
    if (typeof amountPence !== "number" || !Number.isSafeInteger(amountPence) || amountPence < 1 || amountPence > 1_000_000_000) return null;
    seen.add(fundId);
    parts.push({ fundId, amountPence });
  }
  return parts;
}
