import type { IsoDate } from "@/lib/calc";
import { DEFAULT_I18N, type I18n } from "@/i18n/format";
import { CURRENCIES } from "@/lib/locale";
import { checkName, isAmount, isRecord } from "./common";
import { isIsoDate } from "./expense";

/** Checks for Add / Edit debt and Adjust balance. Client-safe: the forms run them before sending. */

export type DebtField = "name" | "owed" | "monthly" | "payBy";

export type DebtInput = {
  name: string;
  /** What is left to pay when it is added. Kept on edit; Adjust balance changes it. */
  owedPence: number;
  payBy: IsoDate | null;
  monthlyPence: number | null;
  icon: string | null;
  colour: string | null;
};

type Failure = { ok: false; error: string; field?: DebtField };
const fail = (error: string, field?: DebtField): Failure => ({ ok: false, error, ...(field ? { field } : {}) });
const amountError = ({ m, fmt, currency }: I18n) => m.validation.target(fmt.money(1), m.validation.tenMillion(CURRENCIES[currency].symbol));

/** A debt's name (1–50), what is left to pay (> 0), and optional monthly payment, pay-by date, icon and colour. */
export function validateDebt(raw: unknown, i18n: I18n = DEFAULT_I18N): { ok: true; input: DebtInput } | Failure {
  if (!isRecord(raw)) return fail(i18n.m.debts.checks.missing);
  const name = checkName(raw.name, "fund", i18n);
  if (!name.ok) return fail(name.error === i18n.m.names.required.fund ? i18n.m.debts.checks.nameIt : name.error, "name");
  if (!isAmount(raw.owedPence, 1, i18n.currency)) return fail(i18n.m.debts.checks.owed, "owed");
  const monthly = raw.monthlyPence === null || raw.monthlyPence === undefined || raw.monthlyPence === 0 ? null : raw.monthlyPence;
  if (monthly !== null && !isAmount(monthly, 1, i18n.currency)) return fail(amountError(i18n), "monthly");
  const payBy = raw.payBy === null || raw.payBy === undefined || raw.payBy === "" ? null : raw.payBy;
  if (payBy !== null && (!isIsoDate(payBy) || payBy < "2000-01-01" || payBy > "2100-12-31")) return fail(i18n.m.debts.checks.payBy, "payBy");
  const icon = typeof raw.icon === "string" && /^[a-z][a-z-]{0,29}$/.test(raw.icon) ? raw.icon : null;
  const colour = typeof raw.colour === "string" && /^[1-8]$/.test(raw.colour) ? raw.colour : null;
  return { ok: true, input: { name: name.value, owedPence: raw.owedPence as number, payBy: payBy as IsoDate | null, monthlyPence: monthly as number | null, icon, colour } };
}

/** Adjust balance: what is left to pay now, £0 or more. */
export function validateLeft(raw: unknown, i18n: I18n = DEFAULT_I18N): { ok: true; leftPence: number } | Failure {
  return isAmount(raw, 0, i18n.currency) ? { ok: true, leftPence: raw as number } : fail(i18n.m.debts.checks.left, "owed");
}
