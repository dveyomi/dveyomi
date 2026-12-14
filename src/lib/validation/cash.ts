import { DEFAULT_I18N, type I18n } from "@/i18n/format";
import { isCashCurrency } from "@/lib/cashCurrency";
import type { CurrencyCode } from "@/lib/locale";
import type { CloseCashInput, WithdrawalInput } from "@/lib/data/cash";
import { isId } from "./budgetEdit";
import { isRecord } from "./common";
import { isIsoDate } from "./expense";

/** The cash forms' checks, shared by the forms and the server. Client-safe. */

export const MAX_NOTE_LENGTH = 100;
/** The database's limits, in hundredths. */
const MAX_LOCAL = 10_000_000_000;
const MAX_HOME = 1_000_000_000;

export type WithdrawalField = "date" | "currency" | "localAmount" | "homeAmount" | "note";
export type WithdrawalValidation = { ok: true; input: WithdrawalInput } | { ok: false; error: string; field?: WithdrawalField };

const amountIn = (v: unknown, max: number): v is number => Number.isSafeInteger(v) && (v as number) >= 1 && (v as number) <= max;

/**
 * Checks untrusted withdrawal input: a date, a cash currency, what you got and
 * what the bank charged (hundredths). In the home currency the two are the same.
 */
export function validateWithdrawal(raw: unknown, home: CurrencyCode, i18n: I18n = DEFAULT_I18N): WithdrawalValidation {
  const ck = i18n.m.cash.checks;
  const fail = (error: string, field?: WithdrawalField): WithdrawalValidation => ({ ok: false, error, ...(field ? { field } : {}) });
  if (!isRecord(raw)) return fail(ck.missing);
  if (!isIsoDate(raw.date)) return fail(ck.date, "date");
  if (!isCashCurrency(raw.currency)) return fail(ck.currency, "currency");
  if (!amountIn(raw.localAmount, MAX_LOCAL)) return fail(ck.local, "localAmount");
  const homeAmount = raw.currency === home ? raw.localAmount : raw.homeAmount;
  if (!amountIn(homeAmount, MAX_HOME)) return fail(raw.currency === home ? ck.local : ck.home, raw.currency === home ? "localAmount" : "homeAmount");
  if (raw.note !== undefined && raw.note !== null && typeof raw.note !== "string") return fail(ck.note(MAX_NOTE_LENGTH), "note");
  const note = typeof raw.note === "string" ? raw.note.trim() : "";
  if (note.length > MAX_NOTE_LENGTH) return fail(ck.note(MAX_NOTE_LENGTH), "note");
  if (raw.fundId !== undefined && raw.fundId !== null && !isId(raw.fundId)) return fail(ck.missing);
  const fundId = raw.fundId === undefined ? undefined : (raw.fundId as string | null);
  return { ok: true, input: { date: raw.date, currency: raw.currency, localAmount: raw.localAmount, homeAmount, note: note || undefined, fundId } };
}

export type CloseCashField = "how" | "categoryId" | "homeReceived";
export type CloseCashChoice = Omit<CloseCashInput, "today" | "name">;
export type CloseCashValidation = { ok: true; input: CloseCashChoice } | { ok: false; error: string; field?: CloseCashField };

/** Checks the leftover-cash choice: spent (a category) or exchanged back (a category for any loss, and what came back, 0 or more). */
export function validateCloseCash(raw: unknown, i18n: I18n = DEFAULT_I18N): CloseCashValidation {
  const ck = i18n.m.cash.checks;
  const fail = (error: string, field?: CloseCashField): CloseCashValidation => ({ ok: false, error, ...(field ? { field } : {}) });
  if (!isRecord(raw) || !isCashCurrency(raw.currency)) return fail(ck.missing);
  if (raw.how !== "spent" && raw.how !== "exchanged") return fail(ck.how, "how");
  if (!isId(raw.categoryId)) return fail(ck.category, "categoryId");
  if (raw.how === "spent") return { ok: true, input: { currency: raw.currency, how: "spent", categoryId: raw.categoryId, homeReceived: null } };
  const received = raw.homeReceived;
  if (!Number.isSafeInteger(received) || (received as number) < 0 || (received as number) > MAX_HOME) return fail(ck.received, "homeReceived");
  return { ok: true, input: { currency: raw.currency, how: "exchanged", categoryId: raw.categoryId, homeReceived: received as number } };
}
