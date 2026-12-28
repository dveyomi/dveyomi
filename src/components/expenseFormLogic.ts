import type { Format } from "@/i18n/format";
import type { Messages } from "@/i18n/messages";
import { debtLeft, fundCovers, looksLikeDebt, matchingPayment, tripOn, type CashSource, type DueItem, type IsoDate } from "@/lib/calc";
import { parseLocal } from "@/lib/cashCurrency";
import type { Kind } from "@/lib/validation/budgetEdit";
import { isIsoDate, type ExpenseFormValues } from "@/lib/validation/expense";

/**
 * The expense form's calculations (ExpenseForm.tsx), kept out of the component so each can be read and
 * tested on its own. None of them changes what the form shows or sends.
 */

export type Category = { id: string; name: string; kind: Kind; icon?: string | null; colour?: string | null };
export type TripOption = { id: string; name: string; startDate: IsoDate; endDate: IsoDate; fundId?: string | null; flag?: string | null };
/** A debt still being paid, for "Which debt?". */
export type DebtOption = { id: string; name: string; leftPence: number };

/** How many category pills show before More (R43). */
const PILLS = 4;

export const tripName = (t: TripOption) => (t.flag ? `${t.flag} ${t.name}` : t.name);

/** "Automatic (Taiwan)" when the date falls in a trip, else "Automatic (no trip)". */
function autoTripLabel(m: Messages, trips: TripOption[], date: string): string {
  const trip = isIsoDate(date) ? tripOn(trips.map((t) => ({ ...t, start: t.startDate, end: t.endDate })), date) : null;
  return m.expenseForm.autoTrip(trip ? trip.name : null);
}

/**
 * The category pills: the chosen and suggested among them, in most-used order, then by name. Editing, the
 * expense's own category leads (B10); tapping another never moves the pills. Also returns every category
 * by name, for More's sheet.
 */
export function pickPills(
  categories: Category[],
  { usage, chosenId, suggestedId, ownId }: { usage: Record<string, number>; chosenId: string | null; suggestedId: string | null; ownId: string | null },
): { byName: Category[]; pills: Category[] } {
  const byName = categories.toSorted((a, b) => a.name.localeCompare(b.name));
  const byUse = byName.toSorted((a, b) => (usage[b.id] ?? 0) - (usage[a.id] ?? 0));
  const first = [chosenId, suggestedId].filter((id): id is string => id !== null);
  const own = ownId === null ? undefined : categories.find((c) => c.id === ownId);
  const pills = [...(own ? [own] : []), ...first.map((id) => categories.find((c) => c.id === id)).filter((c): c is Category => c !== undefined), ...byUse]
    .filter((c, i, all) => all.findIndex((x) => x.id === c.id) === i)
    .slice(0, PILLS)
    .toSorted((a, b) => (a === own ? -1 : b === own ? 1 : byUse.indexOf(a) - byUse.indexOf(b)));
  return { byName, pills };
}

/** Trips: the one picked, or the one its date falls in while Trip is Automatic; and whether the Trip row shows. */
export function tripState(trip: ExpenseFormValues["trip"], date: string, trips: TripOption[]) {
  const autoTrip = !trip || trip === "auto";
  const datedTrip = isIsoDate(date) ? trips.find((t) => t.startDate <= date && date <= t.endDate) : undefined;
  const pickedTrip = autoTrip ? undefined : trips.find((t) => t.id === trip);
  const inTrip = autoTrip ? datedTrip : pickedTrip;
  const showTrip = trips.length > 0 && (datedTrip !== undefined || pickedTrip !== undefined || trip === "none");
  return { autoTrip, inTrip, showTrip };
}

/** The newest date among a currency's sources, for ordering pots. */
const latest = (sources: CashSource[]) => sources.reduce((d, s) => (s.date > d ? s.date : d), "");

/** Cash currencies that can pay (or the one already chosen), newest pot first. */
export function cashCurrenciesFor(cashSources: Record<string, CashSource[]>, current: string | null | undefined): string[] {
  return Object.keys(cashSources)
    .filter((code) => cashSources[code].some((s) => s.leftLocal > 0) || code === current)
    .sort((a, b) => latest(cashSources[b]).localeCompare(latest(cashSources[a])));
}

/** The line under "Which debt?": none picked, this pays it off, or what it brings the debt down to. */
export function debtHint(m: Messages, moneyTrim: (pence: number) => string, categoryName: string, picked: DebtOption | null, amountPence: number): string {
  if (!picked) return m.debts.hintNone(categoryName);
  const after = debtLeft(picked.leftPence, amountPence);
  return after === 0 ? m.debts.hintPaysOff(categoryName, picked.name) : m.debts.hintDown(categoryName, picked.name, moneyTrim(after));
}

/** What Save sends (the server checks it again): only the parts that apply to this expense. */
export function expensePayload(p: {
  values: ExpenseFormValues;
  initial: ExpenseFormValues;
  editing: boolean;
  paidCash: boolean;
  cashCode: string | null;
  cashLocal: number | null;
  amountPence: number | null;
  newCategory: { name: string; kind: Kind } | null;
  fundId: string | null;
  repeat: string | null;
  initialRepeat: string | null;
  countsAs: { ruleId: string; date: string } | null;
  hasTrips: boolean;
  askDebt: boolean;
}): Record<string, unknown> {
  const { values, initial, editing, paidCash, cashCode, cashLocal, amountPence, newCategory, fundId, repeat, initialRepeat, countsAs, hasTrips, askDebt } = p;
  const paid = paidCash
    ? { paidWith: "cash", cash: cashCode ? { currency: cashCode, amount: cashLocal ?? Number.NaN } : null }
    : { amountPence: amountPence ?? Number.NaN, ...(initial.paidWith === "cash" ? { paidWith: "card" } : {}) };
  // Cash can't repeat; editing sends Repeat only when it changed.
  const repeats = paidCash ? {} : editing ? (repeat !== initialRepeat ? { repeat } : {}) : repeat ? { repeat } : {};
  // Which debt?: the pick (or None) while the row shows; an edit that leaves the debt category unlinks it.
  const debt = askDebt ? { debtId: values.debtId ?? null } : initial.debtId ? { debtId: null } : {};
  return {
    name: values.name,
    ...paid,
    date: values.date,
    category: newCategory ?? (values.categoryId ? { id: values.categoryId } : null),
    fundId: paidCash ? null : fundId,
    // Account isn't on the form any more (B10); an expense keeps the one it had.
    accountLabel: values.accountLabel,
    notes: values.notes,
    ...repeats,
    ...(countsAs ? { countsAs: { ruleId: countsAs.ruleId, date: countsAs.date } } : {}),
    ...(hasTrips ? { trip: values.trip ?? "auto" } : {}),
    ...debt,
  };
}

/**
 * Paid with: a recurring payment is always card. At home everything is card (R27); on a trip's dates, or for
 * an expense paid in cash (already, or picked here before the date moved off the trip), Paid with shows (R28),
 * so a cash choice is never hidden.
 */
export function paymentState(p: {
  recurring: boolean;
  values: ExpenseFormValues;
  initialPaidWith: ExpenseFormValues["paidWith"];
  inTrip: boolean;
  cashSources: Record<string, CashSource[]>;
}) {
  const { recurring, values, initialPaidWith, inTrip, cashSources } = p;
  const cashCurrencies = cashCurrenciesFor(cashSources, values.cashCurrency);
  const paidCash = !recurring && values.paidWith === "cash";
  const showPaidWith = !recurring && (inTrip || initialPaidWith === "cash" || paidCash);
  const cashCode = values.cashCurrency && cashCurrencies.includes(values.cashCurrency) ? values.cashCurrency : (cashCurrencies[0] ?? null);
  const cashLocal = cashCode ? parseLocal(values.cashText ?? "", cashCode) : null;
  return { cashCurrencies, paidCash, showPaidWith, cashCode, cashLocal };
}

/**
 * What changes when you pick card or cash. The number you typed stays and only its currency changes (250 is
 * £250, then NT$250). Editing, the amounts already saved are left as they are: a saved NT$250 goes back to
 * its own £5.90, never to £250.
 */
export function switchPaidWith(values: ExpenseFormValues, initial: ExpenseFormValues, editing: boolean, to: "card" | "cash", code?: string): Partial<ExpenseFormValues> {
  const next = { paidWith: to, ...(code ? { cashCurrency: code } : {}) };
  const from = values.paidWith === "cash" ? "cash" : "card";
  if (from === to) return next;
  const [now, saved] = from === "cash" ? [values.cashText ?? "", initial.cashText ?? ""] : [values.amountText, initial.amountText];
  if (editing && now === saved) return next;
  return { ...next, ...(to === "cash" ? { cashText: now } : { amountText: now }) };
}

type FundOption = { id: string; name: string; balancePence?: number };

/**
 * Paid from. A new expense in a trip with its own money is paid from it, until Paid from is changed (step 5).
 * Only a pot that can pay it: one holding less (an empty pot, a trip with no money set aside) leaves it on
 * Spending money, so the expense counts in the budget instead of vanishing into an empty pot. `short` is the
 * chosen pot when it can't pay, for Save's message.
 */
export function fundChoice(p: {
  funds: FundOption[];
  tripFundId: string | null | undefined;
  touched: boolean;
  chosenId: string | null;
  amountPence: number;
  initialFundId: string | null;
  initialAmountPence: number;
}) {
  const { funds, touched, chosenId, amountPence, initialFundId, initialAmountPence } = p;
  const canPay = (fd: FundOption) => fd.balancePence === undefined || fundCovers(fd.balancePence, amountPence, initialFundId === fd.id ? initialAmountPence : 0);
  const tripFund = p.tripFundId ? funds.find((fd) => fd.id === p.tripFundId) : undefined;
  const tripFundId = tripFund && canPay(tripFund) && (tripFund.balancePence === undefined || tripFund.balancePence > 0) ? tripFund.id : null;
  const fundId = touched || !tripFundId ? chosenId : tripFundId;
  const pickedFund = funds.find((x) => x.id === fundId);
  const short = pickedFund?.balancePence !== undefined && !canPay(pickedFund) ? { name: pickedFund.name, balancePence: pickedFund.balancePence } : null;
  return { tripFundId, fundId, pickedFund, short };
}

/** The Trip row's value, and the line under it: picked by its date, or paid from the trip's pot before it starts. */
function tripRowText(
  m: Messages,
  trips: TripOption[],
  values: Pick<ExpenseFormValues, "trip" | "date">,
  { autoTrip, inTrip }: { autoTrip: boolean; inTrip: TripOption | undefined },
  tripFundId: string | null,
): { value: string; hint: string | null } {
  const f = m.expenseForm;
  const hint = inTrip === undefined ? null : autoTrip ? f.tripByDate(inTrip.name) : inTrip.startDate > values.date && tripFundId ? f.tripPot(inTrip.name) : null;
  const value = values.trip === "none" ? f.notInTrip : inTrip ? tripName(inTrip) : autoTripLabel(m, trips, values.date);
  return { value, hint };
}

/**
 * A manual payment that matches one still to be added counts as it (C2n, R133), unless you say it is a
 * different payment (kept per payment) or it repeats (then it is a recurring payment of its own).
 */
function countsAsFor(p: {
  skip: boolean;
  values: Pick<ExpenseFormValues, "name" | "date">;
  amountPence: number | null;
  due: DueItem[];
  different: string | null;
}): DueItem | null {
  if (p.skip || !isIsoDate(p.values.date)) return null;
  const matched = matchingPayment({ name: p.values.name, amountPence: p.amountPence, date: p.values.date }, p.due);
  return matched && p.different !== `${matched.ruleId}|${matched.date}` ? matched : null;
}

type FormView = {
  m: Messages;
  fmt: Format;
  values: ExpenseFormValues;
  initial: ExpenseFormValues;
  editing: boolean;
  recurring: boolean;
  categories: Category[];
  funds: FundOption[];
  debts: DebtOption[];
  trips: TripOption[];
  cashSources: Record<string, CashSource[]>;
  due: DueItem[];
  usage: Record<string, number>;
  suggestedId: string | null;
  newCategory: { name: string; kind: Kind } | null;
  fundTouched: boolean;
  repeat: string | null;
  different: string | null;
};

/** Everything the form shows and sends that follows from what's typed and picked so far. */
export function expenseFormView(v: FormView) {
  const { m, fmt, values, initial, editing, categories, funds, debts, trips, newCategory } = v;
  const { byName, pills } = pickPills(categories, { usage: v.usage, chosenId: values.categoryId, suggestedId: v.suggestedId, ownId: editing ? initial.categoryId : null });
  const suggestedName = v.suggestedId !== null && values.categoryId === v.suggestedId ? categories.find((c) => c.id === v.suggestedId)?.name : undefined;
  const trip = tripState(values.trip, values.date, trips);
  const pay = paymentState({ recurring: v.recurring, values, initialPaidWith: initial.paidWith, inTrip: trip.inTrip !== undefined, cashSources: v.cashSources });
  const amountPence = fmt.parse(values.amountText);
  const fund = fundChoice({
    funds,
    tripFundId: trip.inTrip?.fundId,
    touched: v.fundTouched,
    chosenId: values.fundId,
    amountPence: amountPence ?? 0,
    initialFundId: initial.fundId,
    initialAmountPence: fmt.parse(initial.amountText) ?? 0,
  });
  const categoryName = newCategory?.name.trim() || categories.find((c) => c.id === values.categoryId)?.name || "";
  const debt = debtChoice(m, fmt, { debts, categoryName, values, initialDebtId: initial.debtId, paidCash: pay.paidCash, amountPence: amountPence ?? 0 });
  const countsAs = countsAsFor({ skip: editing || pay.paidCash || v.repeat !== null, values, amountPence, due: v.due, different: v.different });
  return {
    byName,
    pills,
    suggestedName,
    ...pay,
    amountPence,
    fund,
    categoryName,
    ...debt,
    countsAs,
    tripRow: trip.showTrip ? tripRowText(m, trips, values, trip, fund.tripFundId) : null,
    autoTripName: autoTripLabel(m, trips, values.date),
    ...rowsView(m, values, pay, v.cashSources, funds.length > 0 ? (fund.pickedFund?.name ?? m.expenseForm.spendingMoney) : null),
  };
}

/** Which debt?: asked for a card payment in a debt category (or one already linked to a debt), with its hint. */
function debtChoice(
  m: Messages,
  fmt: Format,
  p: { debts: DebtOption[]; categoryName: string; values: ExpenseFormValues; initialDebtId: string | null | undefined; paidCash: boolean; amountPence: number },
) {
  const askDebt = !p.paidCash && p.debts.length > 0 && (looksLikeDebt(p.categoryName) || Boolean(p.initialDebtId));
  const picked = p.debts.find((x) => x.id === p.values.debtId) ?? null;
  return { askDebt, debtHintText: debtHint(m, fmt.moneyTrim, p.categoryName, picked, p.amountPence) };
}

/** The amount as typed and the Paid with and Paid from rows, which follow card or cash. */
function rowsView(
  m: Messages,
  values: ExpenseFormValues,
  pay: ReturnType<typeof paymentState>,
  cashSources: Record<string, CashSource[]>,
  fundName: string | null,
) {
  const { paidCash, cashCode } = pay;
  const cashLabel = cashCode ? m.expenseForm.paidWithCash(cashCode) : m.cash.cashChoice;
  return {
    amountValue: paidCash ? (values.cashText ?? "") : values.amountText,
    cashSourcesNow: cashCode ? (cashSources[cashCode] ?? []) : [],
    paidWithRow: pay.showPaidWith ? { cash: paidCash, value: paidCash ? cashLabel : m.cash.card } : null,
    paidFromRow: paidCash ? null : fundName,
    paidWithValue: paidCash ? (cashCode ? `cash:${cashCode}` : "cash") : "card",
  };
}
