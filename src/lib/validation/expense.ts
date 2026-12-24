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
const MAX_ACCOUNT_LABEL_LENGTH = 50;
export const MAX_NOTES_LENGTH = 500;

/** An existing category by id, or a new one to create in the same save. */
type ExpenseCategory = { id: string } | { name: string; kind: Kind };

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

type PaidWith = "card" | "cash";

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

type Failure = { ok: false; error: string; field?: ExpenseField };
/** One field's check: its cleaned value, or the problem with it. */
type Checked<T> = { ok: true; value: T } | Failure;

const pass = <T>(value: T): Checked<T> => ({ ok: true, value });
const fail = (error: string, field: ExpenseField): Failure => ({ ok: false, error, field });
const isMissing = (v: unknown): v is null | undefined => v === undefined || v === null;

const MAX_CASH_AMOUNT = 10_000_000_000;

type Payment = Pick<ExpenseInput, "amountPence" | "paidWith" | "cash">;

/** How it was paid, and how much: pence for card, the local amount for cash. */
function checkPayment(raw: Record<string, unknown>, i18n: I18n): Checked<Payment> {
  const { paidWith } = raw;
  if (!isMissing(paidWith) && paidWith !== "card" && paidWith !== "cash") return fail(i18n.m.cash.checks.paidWith, "paidWith");
  if (paidWith === "cash") {
    const cash = checkCash(raw.cash, i18n);
    // The server prices cash from the withdrawals; this placeholder is never stored.
    return cash.ok ? pass({ amountPence: 1, paidWith, cash: cash.value }) : cash;
  }
  if (!isAmount(raw.amountPence, 1, i18n.currency)) return fail(amountRequiredError(i18n), "amount");
  return pass({ amountPence: raw.amountPence, ...(paidWith === "card" ? { paidWith } : {}) });
}

function checkCash(raw: unknown, i18n: I18n): Checked<NonNullable<ExpenseInput["cash"]>> {
  const problem = fail(i18n.m.cash.checks.cashAmount, "amount");
  if (!isRecord(raw) || !isCashCurrency(raw.currency)) return problem;
  const amount = raw.amount as number;
  if (!Number.isSafeInteger(amount) || amount < 1 || amount > MAX_CASH_AMOUNT) return problem;
  return pass({ currency: raw.currency, amount });
}

function checkName(raw: unknown, i18n: I18n): Checked<string> {
  const name = typeof raw === "string" ? raw.trim() : "";
  if (!name) return fail(i18n.m.expenseChecks.name, "name");
  if (name.length > MAX_EXPENSE_NAME_LENGTH) return fail(i18n.m.expenseChecks.nameLength(MAX_EXPENSE_NAME_LENGTH), "name");
  return pass(name);
}

function checkCategory(raw: unknown, i18n: I18n): Checked<ExpenseCategory> {
  if (isRecord(raw) && "id" in raw && isId(raw.id)) return pass({ id: raw.id });
  if (isRecord(raw) && !("id" in raw) && "name" in raw) return checkNewCategory(raw, i18n);
  return fail(i18n.m.expenseChecks.category, "category");
}

function checkNewCategory(raw: Record<string, unknown>, i18n: I18n): Checked<ExpenseCategory> {
  const name = checkCategoryName(raw.name, i18n);
  if (!name.ok) {
    const empty = typeof raw.name !== "string" || !raw.name.trim();
    return fail(empty ? i18n.m.expenseChecks.newCategoryName : name.error, "newCategory");
  }
  if (raw.kind !== "need" && raw.kind !== "want") return fail(i18n.m.expenseChecks.markKind(name.value), "newCategory");
  return pass({ name: name.value, kind: raw.kind });
}

function checkDate(raw: unknown, today: IsoDate, i18n: I18n): Checked<IsoDate> {
  if (!isIsoDate(raw)) return fail(i18n.m.expenseChecks.date, "date");
  const range = expenseDateRange(today);
  if (raw < range.min || raw > range.max) return fail(i18n.m.expenseChecks.dateRange, "date");
  return pass(raw);
}

/** A fund can't pay for a cash expense: the money already left it with the withdrawal. */
function checkFund(raw: unknown, paidCash: boolean, i18n: I18n): Checked<string | null> {
  if (isMissing(raw)) return pass(null);
  if (!isId(raw)) return fail(i18n.m.expenseChecks.fund, "fund");
  return paidCash ? fail(i18n.m.cash.checks.cashFund, "fund") : pass(raw);
}

/** Optional text: trimmed, undefined when empty, at most `max` characters. */
function checkText(raw: unknown, max: number, error: string, field: ExpenseField): Checked<string | undefined> {
  if (isMissing(raw)) return pass(undefined);
  if (typeof raw !== "string" || raw.trim().length > max) return fail(error, field);
  return pass(raw.trim() || undefined);
}

function checkRepeat(raw: unknown, paidCash: boolean, i18n: I18n): Checked<Frequency | undefined> {
  if (isMissing(raw)) return pass(undefined);
  if (!isFrequency(raw)) return fail(i18n.m.expenseChecks.repeat, "repeat");
  return paidCash ? fail(i18n.m.cash.checks.cashRepeat, "repeat") : pass(raw);
}

function checkTrip(raw: unknown, i18n: I18n): Checked<string | undefined> {
  if (isMissing(raw)) return pass(undefined);
  return raw === "auto" || raw === "none" || isId(raw) ? pass(raw) : fail(i18n.m.expenseChecks.trip, "trip");
}

/** Null (no debt) and undefined (the form has no debt row) mean different things, so both are kept. */
function checkDebt(raw: unknown, i18n: I18n): Checked<string | null | undefined> {
  return isMissing(raw) || isId(raw) ? pass(raw) : fail(i18n.m.errors.debtNotFound, "debt");
}

const isAmountScope = (v: unknown): v is AmountScope => v === "this" || v === "this_and_future";

/** The same fields without those that are undefined. */
function withoutUndefined<T extends object>(fields: T): { [K in keyof T]: Exclude<T[K], undefined> } {
  return Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== undefined)) as { [K in keyof T]: Exclude<T[K], undefined> };
}

/**
 * Checks untrusted expense input: a name (trimmed, 1–100 characters), an
 * amount of whole pence from 1p to £10m, a real date within
 * `expenseDateRange(today)` (`today` comes from the server, or the page it
 * rendered), an existing category id
 * or a new category's name and kind, an optional fund id, and optional
 * account label (≤50) and notes (≤500), and an optional repeat frequency. Returns the input cleaned, or the
 * first problem in words a person can act on, with its field. The checks run in the form's order.
 */
export function validateExpense(raw: unknown, today: IsoDate, i18n: I18n = DEFAULT_I18N): ExpenseValidation {
  const say = i18n.m.expenseChecks;
  if (!isRecord(raw)) return { ok: false, error: say.missing };
  const paidCash = raw.paidWith === "cash";

  const payment = checkPayment(raw, i18n);
  if (!payment.ok) return payment;
  const name = checkName(raw.name, i18n);
  if (!name.ok) return name;
  const category = checkCategory(raw.category, i18n);
  if (!category.ok) return category;
  const date = checkDate(raw.date, today, i18n);
  if (!date.ok) return date;
  const fund = checkFund(raw.fundId, paidCash, i18n);
  if (!fund.ok) return fund;
  const accountLabel = checkText(raw.accountLabel, MAX_ACCOUNT_LABEL_LENGTH, say.accountLength(MAX_ACCOUNT_LABEL_LENGTH), "accountLabel");
  if (!accountLabel.ok) return accountLabel;
  const notes = checkText(raw.notes, MAX_NOTES_LENGTH, say.notesLength(MAX_NOTES_LENGTH), "notes");
  if (!notes.ok) return notes;
  const repeat = checkRepeat(raw.repeat, paidCash, i18n);
  if (!repeat.ok) return repeat;
  const trip = checkTrip(raw.trip, i18n);
  if (!trip.ok) return trip;
  const debt = checkDebt(raw.debtId, i18n);
  if (!debt.ok) return debt;

  const optional: Partial<ExpenseInput> = withoutUndefined({
    accountLabel: accountLabel.value,
    notes: notes.value,
    repeat: repeat.value,
    amountScope: isAmountScope(raw.amountScope) ? raw.amountScope : undefined,
    trip: trip.value,
    debtId: debt.value,
  });
  return { ok: true, input: { name: name.value, date: date.value, category: category.value, fundId: fund.value, ...payment.value, ...optional } };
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
