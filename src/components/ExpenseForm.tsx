"use client";

import { useI18n } from "@/i18n/client";
import type { Messages } from "@/i18n/messages";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState, useTransition, type FormEvent } from "react";
import {
  AmountHero,
  BottomSheet,
  Button,
  CategoryPill,
  DatePickerSheet,
  FieldError,
  FormError,
  Icon,
  ListPickerSheet,
  PickerRow,
  ScreenHeader,
  SegmentedControl,
  TextInput,
  Tip,
  Toast,
} from "@/components/ds";
import {
  allocateCash,
  debtLeft,
  fundCovers,
  looksLikeDebt,
  matchingPayment,
  rateText,
  suggestionFor,
  tripOn,
  type CashSource,
  type DueItem,
  type Frequency,
  type IsoDate,
  type Suggestion,
} from "@/lib/calc";
import type { CategoryHints } from "@/lib/data/transactions";
import { formatLocal, parseLocal, symbolOf } from "@/lib/cashCurrency";
import { CURRENCIES } from "@/lib/locale";
import type { Kind } from "@/lib/validation/budgetEdit";
import { MAX_NAME_LENGTH } from "@/lib/validation/common";
import {
  expenseDateRange,
  FREQUENCIES,
  isIsoDate,
  MAX_EXPENSE_NAME_LENGTH,
  MAX_NOTES_LENGTH,
  validateExpense,
  type AmountScope,
  type ExpenseField,
  type ExpenseFormValues,
} from "@/lib/validation/expense";
import type { AddAnotherResult } from "@/app/(app)/expenses/actions";
import type { DeletedExpense } from "@/lib/data/transactions";
import { CategoryLooksProvider, useCategoryLook } from "./CategoryLooks";
import { keepExpenseToast } from "./expenseToast";

/** What saving or deleting returns when it fails; on success it navigates away instead. */
type ActionResult = { error: string; field?: ExpenseField } | void;
/** What Delete returns: what its Undo puts back (B1d), or why it failed. */
type DeleteResult = { error: string } | { deleted: DeletedExpense } | void;

/** A debt still being paid, for "Which debt?". */
export type DebtOption = { id: string; name: string; leftPence: number };

type Category = { id: string; name: string; kind: Kind; icon?: string | null; colour?: string | null };
type TripOption = { id: string; name: string; startDate: IsoDate; endDate: IsoDate; fundId?: string | null; flag?: string | null };

type ExpenseFormProps = {
  /** Each name's last category and this budget's usage, for suggesting a category as you type (new expenses only). */
  hints?: CategoryHints;
  /**
   * How often it repeats to begin with: a new expense from "Add a recurring payment" (?repeat=), or a saved
   * payment's own recurring payment (B10q). Editing, only a changed Repeat is sent (null for Never).
   */
  initialRepeat?: Frequency | null;
  categories: Category[];
  /** The user's funds, with what each holds now; with none, the "Paid from" row is left out. */
  funds: { id: string; name: string; balancePence?: number }[];
  /** Debts still being paid, for "Which debt?" (asked in a category that reads as debts, or when one is preset). */
  debts?: DebtOption[];
  /** The user's trips, latest first; with none, no trip choice is sent. */
  trips?: TripOption[];
  today: IsoDate;
  initial: ExpenseFormValues;
  /** Where Close (or Back) goes, and where saving returns to. */
  returnTo: string;
  /** Saves the entered values (the server checks them again). */
  save: (input: unknown) => Promise<ActionResult>;
  /** Given when editing: deletes the expense at once (no "Are you sure?", R131); the screen it goes back to offers Undo (B1d). */
  remove?: () => Promise<DeleteResult>;
  /** Editing a payment of a recurring rule: a changed amount asks which payments it applies to. */
  recurring?: boolean;
  /** Added by its recurring rule on its due day (R38a): one grey line under the amount says so; it asks nothing. */
  automatic?: boolean;
  /** The cash that can pay for it, by currency, oldest first (editing: with this expense's own cash added back). */
  cashSources?: Record<string, CashSource[]>;
  /** New expenses only: save and stay, for "Add another". */
  addAnother?: (input: unknown) => Promise<AddAnotherResult>;
  /** Removes an expense just saved with Add another (its Undo). */
  undo?: (id: string) => Promise<{ error?: string }>;
  /** Under the Add screen's Expense / Saving tabs, which carry Close: no header of its own. */
  inTabs?: boolean;
  /** Recurring payments still to be added (new expenses only): one this expense matches is saved as it (C2n, R133). */
  due?: DueItem[];
};

/** How many category pills show before More (R43). */
const PILLS = 4;
type Sheet = "more" | "date" | "trip" | "paidWith" | "currency" | "from" | "repeat" | "scope";

/** "Automatic (Taiwan)" when the date falls in a trip, else "Automatic (no trip)". */
function autoTripLabel(m: Messages, trips: TripOption[], date: string): string {
  const trip = isIsoDate(date) ? tripOn(trips.map((t) => ({ ...t, start: t.startDate, end: t.endDate })), date) : null;
  return m.expenseForm.autoTrip(trip ? trip.name : null);
}

const tripName = (t: TripOption) => (t.flag ? `${t.flag} ${t.name}` : t.name);

/**
 * Add or edit an expense (C2–C9, CT2, CT2j, B10): the amount at the top, Name, Category pills (the
 * suggestion first, four and More), then Date, Trip, Paid with and Paid from as picker rows, Note beside
 * Repeat, and Add another (or Delete) beside Save at the bottom. A Trip row shows on a trip's dates or
 * when a trip is chosen; Paid with on a trip or when there is cash. Editing a recurring payment's amount
 * asks "Just this payment" or "This and future payments" before saving.
 */
export function ExpenseForm(props: ExpenseFormProps) {
  return (
    <CategoryLooksProvider categories={props.categories}>
      <Form {...props} />
    </CategoryLooksProvider>
  );
}

function Pill({ category, selected, onClick }: { category: Category; selected: boolean; onClick: () => void }) {
  const look = useCategoryLook(category.id);
  return <CategoryPill name={category.name} icon={look?.icon ?? "tag"} colour={look?.series ?? "other"} selected={selected} onClick={onClick} />;
}

function Form({
  hints,
  initialRepeat = null,
  categories,
  funds,
  debts = [],
  trips = [],
  today,
  initial,
  returnTo,
  save,
  remove,
  recurring = false,
  automatic = false,
  cashSources = {},
  addAnother,
  undo,
  inTabs = false,
  due = [],
}: ExpenseFormProps) {
  const router = useRouter();
  const editing = remove !== undefined;
  const i18n = useI18n();
  const { m, fmt, currency: home } = i18n;
  const f = m.expenseForm;
  const categoryLabelId = useId();
  const debtLabelId = useId();
  const [values, setValues] = useState(initial);
  const [newCategory, setNewCategory] = useState<{ name: string; kind: Kind } | null>(null);
  const [error, setError] = useState<{ message: string; field?: ExpenseField } | null>(null);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [repeat, setRepeat] = useState<Frequency | null>(initialRepeat);
  /** A checked save waiting for "Just this payment" / "This and future payments". */
  const [askingScope, setAskingScope] = useState<Record<string, unknown> | null>(null);
  const [saving, startSaving] = useTransition();
  const [deleting, startDeleting] = useTransition();
  const busy = saving || deleting;
  const formRef = useRef<HTMLFormElement>(null);
  const categoryRef = useRef<HTMLDivElement>(null);
  /** Set by the Add another button, so the submit it starts saves and stays. */
  const anotherRef = useRef(false);
  const [toast, setToast] = useState<{ id: string; message: string; subline?: string } | null>(null);
  const close = () => setSheet(null);

  // Move focus to the field a failed save points at.
  useEffect(() => {
    if (!error?.field) return;
    if (error.field === "category") categoryRef.current?.focus();
    else formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [error]);

  const fieldError = (field: ExpenseField) => (error?.field === field ? error.message : undefined);
  function update(patch: Partial<ExpenseFormValues>, field: ExpenseField) {
    setValues((v) => ({ ...v, ...patch }));
    if (error?.field === field) setError(null);
  }

  /** What the form picked from the name (not one you tapped), and why. */
  const [suggestion, setSuggestion] = useState<Suggestion | null>(null);
  const lastByName = useMemo(() => new Map(Object.entries(hints?.lastByName ?? {})), [hints]);
  const usage = hints?.usage ?? {};

  function changeName(name: string) {
    const auto = !editing && hints !== undefined && !newCategory && (values.categoryId === null || values.categoryId === suggestion?.categoryId);
    if (!auto) return update({ name }, "name");
    const next = suggestionFor(name, lastByName, categories);
    setSuggestion(next);
    update({ name, categoryId: next?.categoryId ?? null }, "name");
  }

  function chooseCategory(id: string) {
    setSuggestion(null);
    setNewCategory(null);
    update({ categoryId: id }, "category");
    close();
  }

  function startNewCategory() {
    setSuggestion(null);
    setNewCategory((c) => c ?? { name: "", kind: "need" });
    update({ categoryId: null }, "category");
    close();
  }

  // The pills: the chosen and suggested among them, in most-used order, then by name.
  const byName = categories.toSorted((a, b) => a.name.localeCompare(b.name));
  const byUse = byName.toSorted((a, b) => (usage[b.id] ?? 0) - (usage[a.id] ?? 0));
  const first = [values.categoryId, suggestion?.categoryId ?? null].filter((id): id is string => id !== null);
  // Editing, the expense's own category leads (B10); tapping another never moves the pills.
  const own = editing ? categories.find((c) => c.id === initial.categoryId) : undefined;
  const pills = [...(own ? [own] : []), ...first.map((id) => categories.find((c) => c.id === id)).filter((c): c is Category => c !== undefined), ...byUse]
    .filter((c, i, all) => all.findIndex((x) => x.id === c.id) === i)
    .slice(0, PILLS)
    .toSorted((a, b) => (a === own ? -1 : b === own ? 1 : byUse.indexOf(a) - byUse.indexOf(b)));
  const suggestedName = suggestion && values.categoryId === suggestion.categoryId ? categories.find((c) => c.id === suggestion.categoryId)?.name : undefined;

  // Trips: the one picked, or the one its date falls in while Trip is Automatic.
  const autoTrip = !values.trip || values.trip === "auto";
  const datedTrip = isIsoDate(values.date) ? trips.find((t) => t.startDate <= values.date && values.date <= t.endDate) : undefined;
  const pickedTrip = autoTrip ? undefined : trips.find((t) => t.id === values.trip);
  const inTrip = autoTrip ? datedTrip : pickedTrip;
  const showTrip = trips.length > 0 && (datedTrip !== undefined || pickedTrip !== undefined || values.trip === "none");

  // Paid with: a recurring payment is always card. Cash currencies are listed newest pot first.
  const cashCurrencies = Object.keys(cashSources)
    .filter((code) => cashSources[code].some((s) => s.leftLocal > 0) || code === values.cashCurrency)
    .sort((a, b) => latest(cashSources[b]).localeCompare(latest(cashSources[a])));
  const paidCash = !recurring && values.paidWith === "cash";
  // At home everything is card (R27); on a trip's dates, or for an expense paid in cash (already, or picked
  // here before the date moved off the trip), Paid with shows (R28), so a cash choice is never hidden.
  const showPaidWith = !recurring && (inTrip !== undefined || initial.paidWith === "cash" || paidCash);
  const cashCode = values.cashCurrency && cashCurrencies.includes(values.cashCurrency) ? values.cashCurrency : (cashCurrencies[0] ?? null);
  const cashLocal = cashCode ? parseLocal(values.cashText ?? "", cashCode) : null;

  // A new expense in a trip with its own money is paid from it, until Paid from is changed (step 5).
  const [fundTouched, setFundTouched] = useState(editing || initial.fundId !== null);
  // Only a pot that can pay it: one holding less (an empty pot, a trip with no money set aside) leaves it on
  // Spending money, so the expense counts in the budget instead of vanishing into an empty pot.
  const amountPence = fmt.parse(values.amountText) ?? 0;
  const canPay = (fd: { id: string; balancePence?: number }) =>
    fd.balancePence === undefined || fundCovers(fd.balancePence, amountPence, initial.fundId === fd.id ? (fmt.parse(initial.amountText) ?? 0) : 0);
  const tripFund = inTrip?.fundId ? funds.find((fd) => fd.id === inTrip.fundId) : undefined;
  const tripFundId = tripFund && canPay(tripFund) && (tripFund.balancePence === undefined || tripFund.balancePence > 0) ? tripFund.id : null;
  const fundId = fundTouched || !tripFundId ? values.fundId : tripFundId;
  const pickedFund = funds.find((x) => x.id === fundId);
  const fundName = pickedFund?.name ?? f.spendingMoney;

  const categoryName = newCategory?.name.trim() || categories.find((c) => c.id === values.categoryId)?.name || "";
  const askDebt = !paidCash && debts.length > 0 && (looksLikeDebt(categoryName) || Boolean(initial.debtId));
  const pickedDebt = debts.find((x) => x.id === values.debtId) ?? null;
  const debtAfter = pickedDebt ? debtLeft(pickedDebt.leftPence, fmt.parse(values.amountText) ?? 0) : null;
  const debtHint = !pickedDebt
    ? m.debts.hintNone(categoryName)
    : debtAfter === 0
      ? m.debts.hintPaysOff(categoryName, pickedDebt.name)
      : m.debts.hintDown(categoryName, pickedDebt.name, fmt.moneyTrim(debtAfter ?? pickedDebt.leftPence));

  // A manual payment that matches one still to be added counts as it (C2n, R133), unless you say it is a
  // different payment (kept per payment) or it repeats (then it is a recurring payment of its own).
  const [different, setDifferent] = useState<string | null>(null);
  const matched =
    editing || paidCash || repeat !== null || !isIsoDate(values.date)
      ? null
      : matchingPayment({ name: values.name, amountPence: fmt.parse(values.amountText), date: values.date }, due);
  const countsAs = matched && different !== `${matched.ruleId}|${matched.date}` ? matched : null;

  function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    const raw = {
      name: values.name,
      ...(paidCash
        ? { paidWith: "cash", cash: cashCode ? { currency: cashCode, amount: cashLocal ?? Number.NaN } : null }
        : { amountPence: fmt.parse(values.amountText) ?? Number.NaN, ...(initial.paidWith === "cash" ? { paidWith: "card" } : {}) }),
      date: values.date,
      category: newCategory ?? (values.categoryId ? { id: values.categoryId } : null),
      fundId: paidCash ? null : fundId,
      // Account isn't on the form any more (B10); an expense keeps the one it had.
      accountLabel: values.accountLabel,
      notes: values.notes,
      ...(paidCash ? {} : editing ? (repeat !== initialRepeat ? { repeat } : {}) : repeat ? { repeat } : {}),
      ...(countsAs ? { countsAs: { ruleId: countsAs.ruleId, date: countsAs.date } } : {}),
      ...(trips.length > 0 ? { trip: values.trip ?? "auto" } : {}),
      // Which debt?: the pick (or None) while the row shows; an edit that leaves the debt category unlinks it.
      ...(askDebt ? { debtId: values.debtId ?? null } : initial.debtId ? { debtId: null } : {}),
    };
    const checked = validateExpense(raw, today, i18n);
    if (!checked.ok) return setError({ message: checked.error, field: checked.field });
    if (!paidCash && pickedFund?.balancePence !== undefined && !canPay(pickedFund)) {
      return setError({ message: f.fundShort(pickedFund.name, fmt.money(Math.max(pickedFund.balancePence, 0))), field: "fund" });
    }
    setError(null);
    if (recurring && checked.input.amountPence !== fmt.parse(initial.amountText)) {
      setAskingScope(raw);
      return setSheet("scope");
    }
    if (anotherRef.current && addAnother) {
      anotherRef.current = false;
      return sendAnother(raw, checked.input.amountPence);
    }
    send(raw);
  }

  function send(raw: Record<string, unknown>) {
    startSaving(async () => {
      const result = await save(raw);
      if (result) setError({ message: result.error, field: result.field });
    });
  }

  function sendAnother(raw: Record<string, unknown>, amountPence: number) {
    if (!addAnother) return;
    const what = categoryName || values.name.trim();
    startSaving(async () => {
      const result = await addAnother(raw);
      if ("error" in result) return setError({ message: result.error, field: result.field });
      const { id, safePerDayPence, until } = result.saved;
      setToast({
        id,
        message: f.savedLine(fmt.money(amountPence), what),
        subline: safePerDayPence !== null && until ? f.spendUntil(fmt.money(safePerDayPence), fmt.dayMonth(until)) : undefined,
      });
      // Ready for the next one: same category, date and way of paying.
      setValues((v) => ({ ...v, name: "", amountText: "", cashText: "", notes: "" }));
      setSuggestion(null);
      setRepeat(null);
      formRef.current?.querySelector<HTMLInputElement>("input[inputmode]")?.focus();
    });
  }

  // Undo closes the toast (it closes itself) and you are typing the amount again (C9).
  function undoLast() {
    const last = toast;
    if (!last || !undo) return;
    formRef.current?.querySelector<HTMLInputElement>("input[inputmode]")?.focus();
    startSaving(async () => {
      const result = await undo(last.id);
      if (result.error) return setError({ message: result.error });
    });
  }

  function chooseScope(amountScope: AmountScope) {
    const raw = askingScope;
    setAskingScope(null);
    close();
    if (raw) send({ ...raw, amountScope });
  }

  // No "Are you sure?" (R131): it goes, and the screen it goes back to shows the toast with Undo (B1d).
  function deleteNow() {
    if (!remove || busy) return;
    startDeleting(async () => {
      const result = await remove();
      if (result && "error" in result) return setError({ message: result.error });
      if (result && "deleted" in result) {
        keepExpenseToast({
          kind: "deleted",
          name: initial.name,
          amountPence: fmt.parse(initial.amountText) ?? 0,
          date: initial.date,
          categoryName: categories.find((c) => c.id === initial.categoryId)?.name ?? "",
          deleted: result.deleted,
        }, returnTo);
      }
      router.push(returnTo);
    });
  }

  const dateRange = expenseDateRange(today);
  // The amount's symbol: the cash currency's when paying cash ("NT$", "฿"), else home's (B10 "£12.50").
  const amountSymbol = paidCash && cashCode ? symbolOf(cashCode, i18n.locale) : CURRENCIES[home].symbol;
  const placeholder = `${amountSymbol}0`;
  const amountText = paidCash ? (values.cashText ?? "") : values.amountText;
  const tripHint = inTrip === undefined ? null : autoTrip ? f.tripByDate(inTrip.name) : inTrip.startDate > values.date && tripFundId ? f.tripPot(inTrip.name) : null;
  const tripValue = values.trip === "none" ? f.notInTrip : inTrip ? tripName(inTrip) : autoTripLabel(m, trips, values.date);

  return (
    <form ref={formRef} onSubmit={submit} noValidate aria-busy={busy || undefined} className="flex flex-1 flex-col gap-4">
      {inTabs ? null : editing ? (
        <ScreenHeader kind="back" title={f.expenseTitle} backHref={returnTo} />
      ) : (
        <ScreenHeader kind="close" title={f.addTitle} onClose={() => router.push(returnTo)} />
      )}

      {error && !error.field ? <FormError>{error.message}</FormError> : null}

      <AmountHero
        key={paidCash ? `cash-${cashCode}` : "card"}
        label={f.amount}
        size="form"
        value={amountText}
        symbol={amountSymbol}
        placeholder={placeholder}
        onChange={(text) => update(paidCash ? { cashText: text } : { amountText: text }, "amount")}
        caption={editing ? undefined : amountText.trim() ? f.tapToChange : f.tapToType}
        typingCaption={editing ? undefined : f.typingOnPad}
        error={paidCash && !cashCode ? undefined : fieldError("amount")}
      />
      {automatic ? (
        <p data-automatic className="-mt-2 flex items-center justify-center gap-1.5 text-caption text-muted">
          <Icon name="repeat" size="sm" />
          {f.addedAutomatically}
        </p>
      ) : null}
      {paidCash ? (
        cashCode ? (
          <CashPreview sources={cashSources[cashCode] ?? []} code={cashCode} local={cashLocal} />
        ) : (
          <Tip tone="amber" action={{ label: m.cash.takeOut, href: "/expenses/cash/new" }}>
            {m.cash.noCash}
          </Tip>
        )
      ) : null}
      {paidCash && !cashCode && fieldError("amount") ? <FormError>{fieldError("amount")}</FormError> : null}

      <div className="flex flex-col gap-2">
        <span aria-hidden="true" className="text-label font-semibold text-muted">
          {f.name}
        </span>
        <TextInput
          label={f.name}
          value={values.name}
          onChange={(e) => changeName(e.target.value)}
          error={fieldError("name")}
          maxLength={MAX_EXPENSE_NAME_LENGTH}
          autoComplete="off"
          placeholder={f.whatWasIt}
        />
        {countsAs ? (
          <Tip tone="info" action={{ label: f.differentPayment, onClick: () => setDifferent(`${countsAs.ruleId}|${countsAs.date}`), inline: true }}>
            {f.countsAs(countsAs.name, fmt.shortDate(countsAs.date))}
          </Tip>
        ) : null}
      </div>

      <div className="flex flex-col gap-2">
        <span id={categoryLabelId} className="text-label font-semibold text-muted">
          {f.category}
        </span>
        <div ref={categoryRef} role="group" aria-labelledby={categoryLabelId} tabIndex={-1} className="flex flex-wrap gap-2 rounded-field outline-none">
          {pills.map((c) => (
            <Pill key={c.id} category={c} selected={!newCategory && c.id === values.categoryId} onClick={() => chooseCategory(c.id)} />
          ))}
          {newCategory ? <CategoryPill name={f.newCategoryShort} icon="plus" colour="brand" selected onClick={() => setSheet("more")} /> : null}
          <CategoryPill name={f.more} icon="more" colour="other" onClick={() => setSheet("more")} />
        </div>
        {suggestion && suggestedName ? (
          <p className="flex items-center gap-1.5 text-caption text-accent-fg">
            <Icon name="history" size="sm" />
            {suggestion.why === "history" ? f.suggestedHistory(suggestedName, values.name.trim()) : f.suggestedWord(suggestion.word)}
          </p>
        ) : null}
        <FieldError announce>{fieldError("category")}</FieldError>
      </div>

      {newCategory ? (
        <fieldset className="flex flex-col gap-3 rounded-field border border-border-field bg-card p-3.5">
          <legend className="sr-only">{f.newCategoryShort}</legend>
          <TextInput
            label={f.categoryName}
            placeholder={f.categoryName}
            value={newCategory.name}
            onChange={(e) => {
              setNewCategory({ ...newCategory, name: e.target.value });
              if (error?.field === "newCategory") setError(null);
            }}
            error={fieldError("newCategory")}
            maxLength={MAX_NAME_LENGTH}
            autoComplete="off"
          />
          <SegmentedControl
            label={f.needOrWant}
            size="card"
            options={[
              { value: "need" as const, label: f.kinds.need },
              { value: "want" as const, label: f.kinds.want },
            ]}
            value={newCategory.kind}
            onChange={(kind) => setNewCategory({ ...newCategory, kind })}
          />
          <p className="text-caption text-muted">{f.newCategoryHint}</p>
        </fieldset>
      ) : null}

      {askDebt ? (
        <div className="flex flex-col gap-2">
          <span id={debtLabelId} className="text-label font-semibold text-muted">
            {m.debts.whichDebt}
          </span>
          <div role="group" aria-labelledby={debtLabelId} className="flex flex-wrap gap-2">
            {[...debts.map((x) => ({ id: x.id, name: x.name })), { id: "", name: m.debts.none }].map((x) => (
              <CategoryPill key={x.id || "none"} name={x.name} colour="brand" selected={(values.debtId ?? "") === x.id} onClick={() => update({ debtId: x.id || null }, "debt")} />
            ))}
          </div>
          <Tip tone="info" plain>
            {debtHint}
          </Tip>
          <FieldError announce>{fieldError("debt")}</FieldError>
        </div>
      ) : null}

      <div className="flex flex-col gap-1.5">
        <PickerRow icon="calendar" label={f.date} value={isIsoDate(values.date) ? fmt.dateLabel(values.date, today) : ""} onOpen={() => setSheet("date")} />
        <FieldError announce>{fieldError("date")}</FieldError>
      </div>

      {showTrip ? (
        <div className="flex flex-col gap-1.5">
          <PickerRow icon="plane" label={f.trip} value={tripValue} onOpen={() => setSheet("trip")} />
          {tripHint ? <p className="px-1 text-caption text-muted">{tripHint}</p> : null}
          <FieldError announce>{fieldError("trip")}</FieldError>
        </div>
      ) : null}

      {showPaidWith ? (
        <PickerRow
          icon={paidCash ? "wallet" : "credit-card"}
          label={m.cash.paidWith}
          value={paidCash ? (cashCode ? f.paidWithCash(cashCode) : m.cash.cashChoice) : m.cash.card}
          onOpen={() => setSheet("paidWith")}
        />
      ) : null}

      {funds.length > 0 && !paidCash ? (
        <div className="flex flex-col gap-1.5">
          <PickerRow icon="savings" label={f.paidFrom} value={fundName} onOpen={() => setSheet("from")} />
          <FieldError announce>{fieldError("fund")}</FieldError>
        </div>
      ) : null}

      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <TextInput
            label={f.notePlaceholder}
            placeholder={f.notePlaceholder}
            value={values.notes}
            onChange={(e) => update({ notes: e.target.value }, "notes")}
            error={fieldError("notes")}
            maxLength={MAX_NOTES_LENGTH}
            autoComplete="off"
          />
        </div>
        {paidCash ? null : (
          <CategoryPill name={repeat ? m.repeat.chosen[repeat] : m.repeat.label} icon="repeat" colour="ink" selected={repeat !== null} onClick={() => setSheet("repeat")} />
        )}
      </div>
      <FieldError announce>{fieldError("repeat")}</FieldError>

      <div className="sticky bottom-0 mt-auto flex flex-col gap-3 bg-bg pt-4 pb-4">
        {toast ? (
          <Toast key={toast.id} position="inline" message={toast.message} subline={toast.subline} onUndo={undo ? undoLast : undefined} onClose={() => setToast((t) => (t?.id === toast.id ? null : t))} />
        ) : null}
        <div className="flex gap-2.5">
          {editing ? (
            <Button size="bottom" variant="danger" disabled={busy} onClick={deleteNow}>
              {deleting ? f.deleting : f.delete}
            </Button>
          ) : addAnother ? (
            <Button size="bottom" variant="tonal" hug type="submit" disabled={busy} onClick={() => (anotherRef.current = true)}>
              {f.addAnother}
            </Button>
          ) : null}
          <Button size="bottom" variant="primary" type="submit" className="flex-1" disabled={busy} onClick={() => (anotherRef.current = false)}>
            {saving ? m.common.saving : f.saveShort}
          </Button>
        </div>
      </div>

      <BottomSheet title={f.category} open={sheet === "more"} onClose={close} dismiss="done">
        {(["need", "want"] as const).map((kind) => {
          const list = byName.filter((c) => c.kind === kind);
          if (list.length === 0) return null;
          const label = kind === "need" ? f.needs : f.wants;
          return (
            <div key={kind} className="flex flex-col gap-2">
              <span aria-hidden="true" className="text-label font-semibold text-muted">
                {label}
              </span>
              <div role="group" aria-label={label} className="flex flex-wrap gap-2">
                {list.map((c) => (
                  <Pill key={c.id} category={c} selected={!newCategory && c.id === values.categoryId} onClick={() => chooseCategory(c.id)} />
                ))}
              </div>
            </div>
          );
        })}
        <div className="border-t border-border pt-4 pb-4">
          <CategoryPill name={f.newCategoryShort} icon="plus" colour="brand" add onClick={startNewCategory} />
        </div>
      </BottomSheet>

      <DatePickerSheet
        title={f.date}
        open={sheet === "date"}
        onClose={close}
        today={today}
        value={isIsoDate(values.date) ? values.date : today}
        min={dateRange.min}
        max={dateRange.max}
        onChange={(date) => update({ date }, "date")}
      />

      {trips.length > 0 ? (
        <ListPickerSheet
          title={f.trip}
          open={sheet === "trip"}
          onClose={close}
          options={[
            { value: "auto", name: autoTripLabel(m, trips, values.date) },
            ...trips.map((t) => ({ value: t.id, name: tripName(t), detail: fmt.periodRange(t.startDate, t.endDate) })),
            { value: "none", name: f.notInTrip },
          ]}
          value={values.trip ?? "auto"}
          onChange={(trip) => update({ trip }, "trip")}
        />
      ) : null}

      <ListPickerSheet
        title={m.cash.paidWith}
        open={sheet === "paidWith"}
        onClose={close}
        options={[
          { value: "card", name: m.cash.card },
          ...(cashCurrencies.length > 0 ? cashCurrencies.map((code) => ({ value: `cash:${code}`, name: f.paidWithCash(code) })) : [{ value: "cash", name: m.cash.cashChoice }]),
        ]}
        value={paidCash ? (cashCode ? `cash:${cashCode}` : "cash") : "card"}
        onChange={(picked) => {
          const [paidWith, code] = picked.split(":");
          update({ paidWith: paidWith as "card" | "cash", ...(code ? { cashCurrency: code } : {}) }, "amount");
        }}
      />

      {funds.length > 0 ? (
        <ListPickerSheet
          title={f.paidFrom}
          open={sheet === "from"}
          onClose={close}
          options={[{ value: "", name: f.spendingMoney }, ...funds.map((x) => ({ value: x.id, name: x.name }))]}
          value={fundId ?? ""}
          onChange={(picked) => {
            setFundTouched(true);
            update({ fundId: picked || null }, "fund");
          }}
        />
      ) : null}


      <ListPickerSheet
        title={m.repeat.label}
        subtitle={f.repeatBody}
        look="check"
        open={sheet === "repeat"}
        onClose={close}
        options={[{ value: "never", name: m.repeat.never }, ...FREQUENCIES.map((q) => ({ value: q, name: m.repeat.frequency[q] }))]}
        value={repeat ?? "never"}
        onChange={(picked) => setRepeat(picked === "never" ? null : (picked as Frequency))}
      />

      <BottomSheet
        title={m.repeat.changeTitle(values.name.trim() || initial.name)}
        description={m.repeat.changeBody}
        open={sheet === "scope"}
        onClose={() => {
          setAskingScope(null);
          close();
        }}
        dismiss="none"
      >
        <Button size="bottom" variant="primary" onClick={() => chooseScope("this")}>
          {m.repeat.justThis}
        </Button>
        <Button size="bottom" variant="tonal" onClick={() => chooseScope("this_and_future")}>
          {m.repeat.thisAndFuture}
        </Button>
      </BottomSheet>

    </form>
  );
}

/** The newest date among a currency's sources, for ordering pots. */
const latest = (sources: CashSource[]) => sources.reduce((d, s) => (s.date > d ? s.date : d), "");

/**
 * What a cash amount costs at home, from the oldest cash first, at each
 * withdrawal's own rate. Before saving, so the server's figure is the one kept.
 */
function CashPreview({ sources, code, local }: { sources: CashSource[]; code: string; local: number | null }) {
  const { m, fmt, locale, currency: home } = useI18n();
  const c = m.cash;
  if (local === null) return null;
  const result = allocateCash(sources, local);
  const money = (n: number) => formatLocal(n, code, locale);
  if ("short" in result) {
    const left = sources.reduce((sum, s) => sum + s.leftLocal, 0);
    return <FormError>{c.short(money(left))}</FormError>;
  }
  // Cash in the home currency costs what it says.
  if (code === home) return null;
  const rateOf = (id: string) => {
    const s = sources.find((x) => x.id === id);
    return s ? c.rate(`${CURRENCIES[home].symbol}1`, rateText(s.localAmount, s.homeAmount), code) : "";
  };
  if (result.parts.length === 1)
    return (
      <p className="-mt-2 text-center text-caption text-muted" aria-live="polite">
        {c.preview(fmt.money(result.home), rateOf(result.parts[0].withdrawalId))}
      </p>
    );
  return (
    <div className="-mt-2 text-center text-caption text-muted" aria-live="polite">
      <ul>
        {result.parts.map((p) => (
          <li key={p.withdrawalId}>{c.previewPart(money(p.local), rateOf(p.withdrawalId))}</li>
        ))}
      </ul>
      <p>{c.previewTotal(fmt.money(result.home))}</p>
    </div>
  );
}
