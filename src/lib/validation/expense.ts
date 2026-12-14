import type { Frequency, IsoDate } from "@/lib/calc";
import { isCashCurrency } from "@/lib/cashCurrency";
import { checkCategoryName, isId, type Kind } from "./budgetEdit";
import { DEFAULT_I18N, type I18n } from "@/i18n/format";
import { amountRequiredError, isAmount, isRecord } from "./common";

/**
 * The add/edit expense form's input and its checks. Client-safe: the form runs
 * the same check before sending that the server action runs on receipt.
 */

export const MAX_EXPENSE_NAME_LENGTH = 100;
export const MAX_ACCOUNT_LABEL_LENGTH = 50;
export const MAX_NOTES_LENGTH = 500;
export const AMOUNT_ERROR = "Enter an amount greater than £0.00, e.g. 12.50";

/** An existing category by id, or a new one to create in the same save. */
export type ExpenseCategory = { id: string } | { name: string; kind: Kind };

/** A checked expense. Optional text is left out when empty. */
export type ExpenseInput = {
  name: string;
  amountPence: number;
  date: IsoDate;
  category: ExpenseCategory;
  fundId: string | null;
  accountLabel?: string;
  notes?: string;
  /** Repeat (new expenses only): make it the first payment of a recurring rule. */
  repeat?: Frequency;
  /** Editing a recurring payment's amount: just this payment, or this and later unchecked ones (the price from its date). */
  amountScope?: AmountScope;
  /** The Trip row: "auto" (by date), "none" (not in a trip) or a trip's id. Left out when the form has no Trip row. */
  trip?: string;
  /** Which debt? (step 4): the debt this payment brings down, or null for none. Left out when the form has no debt row. */
  debtId?: string | null;
  /** How it was paid; left out is card. */
  paidWith?: PaidWith;
  /** Paid with cash: the local amount (hundredths) and its currency; `amountPence` is then worked out by the server. */
  cash?: { currency: string; amount: number };
};

export type PaidWith = "card" | "cash";

export type AmountScope = "this" | "this_and_future";

/** The frequencies a recurring payment can have (§5.8), in the order the form lists them. */
export const FREQUENCIES: readonly Frequency[] = ["weekly", "fortnightly", "monthly", "quarterly", "annually"];
export const isFrequency = (v: unknown): v is Frequency => FREQUENCIES.includes(v as Frequency);

/** The form field a problem belongs to. */
export type ExpenseField =
  | "amount"
  | "name"
  | "category"
  | "newCategory"
  | "date"
  | "fund"
  | "accountLabel"
  | "notes"
  | "repeat"
  | "trip"
  | "debt"
  | "paidWith";

export type ExpenseValidation = { ok: true; input: ExpenseInput } | { ok: false; error: string; field?: ExpenseField };

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Whether `v` is a real calendar date written as YYYY-MM-DD. */
export function isIsoDate(v: unknown): v is IsoDate {
  if (typeof v !== "string") return false;
  const m = ISO_DATE.exec(v);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d;
}

/**
 * The dates an expense may have: from 10 years before `today` to a year
 * after it (same day of the year). Compared as YYYY-MM-DD strings.
 */
export function expenseDateRange(today: IsoDate): { min: IsoDate; max: IsoDate } {
  const year = Number(today.slice(0, 4));
  const rest = today.slice(4);
  return { min: `${year - 10}${rest}`, max: `${year + 1}${rest}` };
}
export const DATE_RANGE_ERROR = "Choose a date within the last 10 years or the next 12 months.";

/** Optional text: trimmed, left out when empty, at most `max` characters. */
function optionalText(raw: unknown, max: number): { ok: true; value?: string } | { ok: false } {
  if (raw === undefined || raw === null) return { ok: true };
  if (typeof raw !== "string") return { ok: false };
  const value = raw.trim();
  if (value.length > max) return { ok: false };
  return value ? { ok: true, value } : { ok: true };
}

/**
 * Checks untrusted expense input: a name (trimmed, 1–100 characters), an
 * amount of whole pence from 1p to £10m, a real date within
 * `expenseDateRange(today)` (`today` comes from the server, or the page it
 * rendered), an existing category id
 * or a new category's name and kind, an optional fund id, and optional
 * account label (≤50) and notes (≤500), and an optional repeat frequency. Returns the input cleaned, or the
 * first problem in words a person can act on, with its field.
 */
export function validateExpense(raw: unknown, today: IsoDate, i18n: I18n = DEFAULT_I18N): ExpenseValidation {
  const fail = (error: string, field?: ExpenseField): ExpenseValidation => ({ ok: false, error, ...(field ? { field } : {}) });
  if (!isRecord(raw)) return fail(i18n.m.expenseChecks.missing);

  if (raw.paidWith !== undefined && raw.paidWith !== null && raw.paidWith !== "card" && raw.paidWith !== "cash")
    return fail(i18n.m.cash.checks.paidWith, "paidWith");
  const paidCash = raw.paidWith === "cash";
  let cash: ExpenseInput["cash"];
  if (paidCash) {
    const c = raw.cash;
    if (!isRecord(c) || !isCashCurrency(c.currency) || !Number.isSafeInteger(c.amount) || (c.amount as number) < 1 || (c.amount as number) > 10_000_000_000)
      return fail(i18n.m.cash.checks.cashAmount, "amount");
    cash = { currency: c.currency, amount: c.amount as number };
  } else if (!isAmount(raw.amountPence, 1, i18n.currency)) return fail(amountRequiredError(i18n), "amount");
  const name = typeof raw.name === "string" ? raw.name.trim() : "";
  if (!name) return fail(i18n.m.expenseChecks.name, "name");
  if (name.length > MAX_EXPENSE_NAME_LENGTH) return fail(i18n.m.expenseChecks.nameLength(MAX_EXPENSE_NAME_LENGTH), "name");

  let category: ExpenseCategory;
  const c = raw.category;
  if (isRecord(c) && "id" in c) {
    if (!isId(c.id)) return fail(i18n.m.expenseChecks.category, "category");
    category = { id: c.id };
  } else if (isRecord(c) && "name" in c) {
    const catName = checkCategoryName(c.name, i18n);
    if (!catName.ok) {
      const empty = typeof c.name !== "string" || !c.name.trim();
      return fail(empty ? i18n.m.expenseChecks.newCategoryName : catName.error, "newCategory");
    }
    if (c.kind !== "need" && c.kind !== "want") return fail(i18n.m.expenseChecks.markKind(catName.value), "newCategory");
    category = { name: catName.value, kind: c.kind };
  } else {
    return fail(i18n.m.expenseChecks.category, "category");
  }

  if (!isIsoDate(raw.date)) return fail(i18n.m.expenseChecks.date, "date");
  const range = expenseDateRange(today);
  if (raw.date < range.min || raw.date > range.max) return fail(i18n.m.expenseChecks.dateRange, "date");
  if (raw.fundId !== null && raw.fundId !== undefined && !isId(raw.fundId)) return fail(i18n.m.expenseChecks.fund, "fund");
  if (paidCash && raw.fundId) return fail(i18n.m.cash.checks.cashFund, "fund");

  const accountLabel = optionalText(raw.accountLabel, MAX_ACCOUNT_LABEL_LENGTH);
  if (!accountLabel.ok) return fail(i18n.m.expenseChecks.accountLength(MAX_ACCOUNT_LABEL_LENGTH), "accountLabel");
  const notes = optionalText(raw.notes, MAX_NOTES_LENGTH);
  if (!notes.ok) return fail(i18n.m.expenseChecks.notesLength(MAX_NOTES_LENGTH), "notes");
  if (raw.repeat !== undefined && raw.repeat !== null && !isFrequency(raw.repeat)) return fail(i18n.m.expenseChecks.repeat, "repeat");
  if (paidCash && raw.repeat) return fail(i18n.m.cash.checks.cashRepeat, "repeat");
  const trip = raw.trip;
  if (trip !== undefined && trip !== null && trip !== "auto" && trip !== "none" && !isId(trip)) return fail(i18n.m.expenseChecks.trip, "trip");
  if (raw.debtId !== undefined && raw.debtId !== null && !isId(raw.debtId)) return fail(i18n.m.errors.debtNotFound, "debt");

  return {
    ok: true,
    input: {
      name,
      // Cash: the server prices it from the withdrawals; this placeholder is never stored.
      amountPence: cash ? 1 : (raw.amountPence as number),
      date: raw.date,
      category,
      fundId: (raw.fundId as string | null | undefined) ?? null,
      ...(accountLabel.value ? { accountLabel: accountLabel.value } : {}),
      ...(notes.value ? { notes: notes.value } : {}),
      ...(isFrequency(raw.repeat) ? { repeat: raw.repeat } : {}),
      ...(raw.amountScope === "this" || raw.amountScope === "this_and_future" ? { amountScope: raw.amountScope } : {}),
      ...(typeof trip === "string" ? { trip } : {}),
      ...(raw.debtId !== undefined ? { debtId: raw.debtId as string | null } : {}),
      ...(cash ? { paidWith: "cash" as const, cash } : raw.paidWith === "card" ? { paidWith: "card" as const } : {}),
    },
  };
}

/** The form's fields as text, before checking. `categoryId` is null until one is chosen. */
export type ExpenseFormValues = {
  name: string;
  amountText: string;
  date: IsoDate;
  categoryId: string | null;
  fundId: string | null;
  accountLabel: string;
  notes: string;
  /** The Trip row: "auto", "none" or a trip's id. Left out means automatic. */
  trip?: string;
  /** Which debt? row: a debt's id, or null for none. */
  debtId?: string | null;
  /** Left out is card. */
  paidWith?: PaidWith;
  /** Paid with cash: its currency and the local amount as typed. */
  cashCurrency?: string;
  cashText?: string;
};

/**
 * A new expense's starting values: the category from ?category= when it is
 * one of the user's, and the date from ?date= when it is a real date (a
 * tapped calendar day), else today.
 */
export function newExpenseValues(
  params: { category?: string | string[]; date?: string | string[]; name?: string | string[]; debt?: string | string[]; trip?: string | string[] },
  categories: { id: string }[],
  today: IsoDate,
  debts: { id: string }[] = [],
  trips: { id: string }[] = [],
): ExpenseFormValues {
  const trip = typeof params.trip === "string" && trips.some((t) => t.id === params.trip) ? params.trip : null;
  const debt = typeof params.debt === "string" && debts.some((d) => d.id === params.debt) ? params.debt : null;
  const category = typeof params.category === "string" ? params.category : null;
  const date = typeof params.date === "string" && isIsoDate(params.date) ? params.date : today;
  return {
    name: typeof params.name === "string" ? params.name.trim().slice(0, 80) : "",
    amountText: "",
    date,
    categoryId: categories.some((c) => c.id === category) ? category : null,
    fundId: null,
    accountLabel: "",
    notes: "",
    ...(debt ? { debtId: debt } : {}),
    ...(trip ? { trip } : {}),
  };
}
