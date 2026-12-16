import { isId } from "./budgetEdit";
import { DEFAULT_I18N, type I18n } from "@/i18n/format";
import { amountLimits, checkName, isAmount, isRecord } from "./common";

/**
 * Where an ended period's leftover goes (one whole amount, spec §5.9). The
 * amount is never part of the choice: the server works it out.
 */
export type LeftoverChoice =
  | { destination: "fund"; fundId: string }
  | { destination: "fund"; newFundName: string }
  | { destination: "next_period" }
  | { destination: "unassigned" };

export type LeftoverChoiceCheck = { ok: true; choice: LeftoverChoice | null } | { ok: false; error: string };

/**
 * Checks an untrusted leftover choice. `null` is allowed (nothing left over:
 * the review is only marked done). A fund choice names an existing fund or a
 * new one (trimmed, 1–50 characters). Anything else, an amount included, is
 * ignored.
 */
export function validateLeftoverChoice(raw: unknown, i18n: I18n = DEFAULT_I18N): LeftoverChoiceCheck {
  const r = i18n.m.review;
  if (raw === null) return { ok: true, choice: null };
  if (!isRecord(raw)) return { ok: false, error: r.chooseLeftover };
  const { destination } = raw;
  if (destination === "next_period" || destination === "unassigned") return { ok: true, choice: { destination } };
  if (destination !== "fund") return { ok: false, error: r.chooseLeftover };
  if (raw.newFundName !== undefined) {
    const name = checkName(raw.newFundName, "fund", i18n);
    return name.ok ? { ok: true, choice: { destination, newFundName: name.value } } : { ok: false, error: name.error };
  }
  if (!isId(raw.fundId)) return { ok: false, error: r.chooseFund };
  return { ok: true, choice: { destination, fundId: raw.fundId } };
}

/** A raised budget for one category: whole pence, £0.01 to £10m. */
export function validateRaise(
  categoryId: unknown,
  amountPence: unknown,
  i18n: I18n = DEFAULT_I18N,
): { ok: true } | { ok: false; error: string } {
  if (!isId(categoryId)) return { ok: false, error: i18n.m.review.categoryNotFound };
  if (!isAmount(amountPence, 1, i18n.currency)) {
    const { min, max } = amountLimits(i18n, 1);
    return { ok: false, error: i18n.m.validation.amountRange(min, max) };
  }
  return { ok: true };
}

/** One part of a split leftover, checked: the next budget (fundId null) or a fund, whole pence of 1p or more. */
export type SplitPartInput = { fundId: string | null; amountPence: number };

/**
 * Checks an untrusted split (D9d): the total the page showed (whole pence, 1p or more) and 1–20 parts,
 * each the next budget (once) or a fund id (each once), with 1p or more. Whether they add up to the
 * leftover is checked against the stored figures by the data layer.
 */
export function validateSplit(shownPence: unknown, rawParts: unknown): { ok: true; shownPence: number; parts: SplitPartInput[] } | { ok: false } {
  const whole = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= 1_000_000_000;
  if (!whole(shownPence) || !Array.isArray(rawParts) || rawParts.length === 0 || rawParts.length > 20) return { ok: false };
  const parts: SplitPartInput[] = [];
  const seen = new Set<string>();
  for (const raw of rawParts as unknown[]) {
    if (!isRecord(raw) || !whole(raw.amountPence)) return { ok: false };
    const fundId = raw.fundId === null ? null : isId(raw.fundId) ? raw.fundId : undefined;
    if (fundId === undefined) return { ok: false };
    const key = fundId ?? "next";
    if (seen.has(key)) return { ok: false };
    seen.add(key);
    parts.push({ fundId, amountPence: raw.amountPence });
  }
  return { ok: true, shownPence, parts };
}
