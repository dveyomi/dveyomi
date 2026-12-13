"use client";

import { useI18n } from "@/i18n/client";
import type { Messages } from "@/i18n/messages";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition, type FormEvent } from "react";
import {
  AmountInput,
  Button,
  ButtonLink,
  ConfirmDialog,
  DateRow,
  FormActions,
  IconButton,
  InputRow,
  Notice,
  RadioSegments,
  RowGroup,
  SelectRow,
  TextField,
  Toast,
} from "@/components/ui";
import { allocateCash, looksLikeDebt, rateText, suggestCategory, tripOn, type CashSource, type Frequency, type IsoDate } from "@/lib/calc";
import type { CategoryHints } from "@/lib/data/transactions";
import { formatLocal, parseLocal } from "@/lib/cashCurrency";
import { CURRENCIES } from "@/lib/locale";
import type { Kind } from "@/lib/validation/budgetEdit";
import { MAX_NAME_LENGTH } from "@/lib/validation/common";
import {
  expenseDateRange,
  isIsoDate,
  MAX_ACCOUNT_LABEL_LENGTH,
  MAX_EXPENSE_NAME_LENGTH,
  MAX_NOTES_LENGTH,
  validateExpense,
  type ExpenseField,
  type ExpenseFormValues,
} from "@/lib/validation/expense";
import type { AddAnotherResult } from "@/app/(app)/expenses/actions";
import { EditRecurringPrompt, type AmountScope } from "./EditRecurringPrompt";
import { CategoryChips } from "./CategoryChips";
import { WhichDebt, type DebtOption } from "./WhichDebt";
import { RepeatFields } from "./RepeatFields";

/** What saving or deleting returns when it fails; on success it navigates away instead. */
type ActionResult = { error: string; field?: ExpenseField } | void;

type ExpenseFormProps = {
  /** Each name's last category and this budget's usage, for suggesting a category as you type (new expenses only). */
  hints?: CategoryHints;
  /** A new expense that starts as a recurring payment (?repeat= from "Add a recurring payment"). */
  initialRepeat?: Frequency | null;
  categories: { id: string; name: string; kind: Kind }[];
  /** The user's funds; with none, the "Paid from fund" row is left out. */
  funds: { id: string; name: string }[];
  /** Debts still being paid, for "Which debt?" (asked in a category that reads as debts, or when one is preset). */
  debts?: DebtOption[];
  /** The user's trips, latest first; with none, the "Trip" row is left out (and no trip choice is sent). */
  trips?: { id: string; name: string; startDate: IsoDate; endDate: IsoDate; fundId?: string | null }[];
  today: IsoDate;
  initial: ExpenseFormValues;
  /** Where Close goes (and where saving returns to). */
  returnTo: string;
  /** Saves the entered values (the server checks them again). */
  save: (input: unknown) => Promise<ActionResult>;
  /** Given when editing: deletes the expense, after confirming. */
  remove?: () => Promise<ActionResult>;
  /** Editing a payment of a recurring rule: a changed amount asks which payments it applies to. */
  recurring?: boolean;
  /** Auto-added by a recurring payment and not yet checked: offers "Mark as checked". */
  unchecked?: boolean;
  /** Clears "unchecked" (given with `unchecked`). */
  markChecked?: () => Promise<{ error?: string }>;
  /** The cash that can pay for it, by currency, oldest first (editing: with this expense's own cash added back). */
  cashSources?: Record<string, CashSource[]>;
  /** New expenses only: save and stay, for "Add another". */
  addAnother?: (input: unknown) => Promise<AddAnotherResult>;
  /** Removes an expense just saved with Add another (its Undo). */
  undo?: (id: string) => Promise<{ error?: string }>;
  /** Under the Add screen's Expense / Saving tabs, which carry Close: no header row of its own. */
  inTabs?: boolean;
};

/** The Category select's value for "New category". Category ids are UUIDs, so it can't clash. */
const NEW_CATEGORY = "new";

/** "Automatic (Taiwan)" when the date falls in a trip, else "Automatic (no trip)". */
function autoTripLabel(m: Messages, trips: NonNullable<ExpenseFormProps["trips"]>, date: string): string {
  const trip = isIsoDate(date) ? tripOn(trips.map((t) => ({ ...t, start: t.startDate, end: t.endDate })), date) : null;
  return m.expenseForm.autoTrip(trip ? trip.name : null);
}

/**
 * Add or edit an expense (§5.7): a large amount at the top, then name,
 * category (or a new one), date, the fund it was paid from, account and
 * notes. Close and save sit at the top; editing adds a red Delete Expense at
 * the bottom. A fund-paid expense keeps its category. Adding offers Repeat
 * (§5.8); editing a recurring payment's amount asks "Just this payment" or
 * "This and future payments" before saving. With trips, a Trip row sets
 * which trip it belongs to (§5.12): automatic by date, a trip, or none.
 */
export function ExpenseForm({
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
  unchecked = false,
  markChecked,
  cashSources = {},
  addAnother,
  undo,
  inTabs = false,
}: ExpenseFormProps) {
  const router = useRouter();
  const editing = remove !== undefined;
  const i18n = useI18n();
  const { m, fmt } = i18n;
  const f = m.expenseForm;
  const [values, setValues] = useState(initial);
  const [newCategory, setNewCategory] = useState<{ name: string; kind: Kind } | null>(null);
  const [error, setError] = useState<{ message: string; field?: ExpenseField } | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [repeat, setRepeat] = useState<Frequency | null>(initialRepeat);
  /** A checked save waiting for "Just this payment" / "This and future payments". */
  const [askingScope, setAskingScope] = useState<Record<string, unknown> | null>(null);
  const [checking, startChecking] = useTransition();
  const [saving, startSaving] = useTransition();
  const [deleting, startDeleting] = useTransition();
  const busy = saving || deleting || checking;
  const formRef = useRef<HTMLFormElement>(null);
  /** Set by the Add another button, so the submit it starts saves and stays. */
  const anotherRef = useRef(false);
  const [toast, setToast] = useState<{ id: string; name: string; title: string; detail: string | null; undone?: boolean } | null>(null);

  // Move focus to the field a failed save points at.
  useEffect(() => {
    if (error?.field) formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [error]);

  const fieldError = (field: ExpenseField) => (error?.field === field ? error.message : null);
  function update(patch: Partial<ExpenseFormValues>, field: ExpenseField) {
    setValues((v) => ({ ...v, ...patch }));
    if (error?.field === field) setError(null);
  }

  /** The category this form picked from the name (not one you tapped). */
  const [suggested, setSuggested] = useState<string | null>(null);
  const lastByName = useMemo(() => new Map(Object.entries(hints?.lastByName ?? {})), [hints]);
  const order = useMemo(
    () => Object.entries(hints?.usage ?? {}).toSorted((a, b) => b[1] - a[1]).map(([id]) => id),
    [hints],
  );

  function changeName(name: string) {
    const auto = !editing && hints !== undefined && !newCategory && (values.categoryId === null || values.categoryId === suggested);
    if (!auto) return update({ name }, "name");
    const next = suggestCategory(name, lastByName, categories);
    setSuggested(next);
    update({ name, categoryId: next }, "name");
  }

  function chooseCategory(value: string) {
    setSuggested(null);
    if (value === NEW_CATEGORY) {
      setNewCategory((c) => c ?? { name: "", kind: "need" });
      update({ categoryId: null }, "category");
    } else {
      setNewCategory(null);
      update({ categoryId: value }, "category");
    }
    if (error?.field === "newCategory") setError(null);
  }

  // Paid with: a recurring payment is always card. Cash currencies are listed newest pot first.
  const paidCash = !recurring && values.paidWith === "cash";
  // A new expense dated in a trip with its own money is paid from it, until Paid from is changed (step 5).
  const [fundTouched, setFundTouched] = useState(editing || initial.fundId !== null);
  const autoTrip = !values.trip || values.trip === "auto";
  const datedTrip = autoTrip && isIsoDate(values.date) ? trips.find((t) => t.startDate <= values.date && values.date <= t.endDate) : undefined;
  const tripFundId = datedTrip?.fundId && funds.some((fd) => fd.id === datedTrip.fundId) ? datedTrip.fundId : null;
  const fundId = fundTouched || !tripFundId ? values.fundId : tripFundId;
  const cashCurrencies = Object.keys(cashSources)
    .filter((code) => cashSources[code].some((s) => s.leftLocal > 0) || code === values.cashCurrency)
    .sort((a, b) => latest(cashSources[b]).localeCompare(latest(cashSources[a])));
  const cashCode = values.cashCurrency && cashCurrencies.includes(values.cashCurrency) ? values.cashCurrency : (cashCurrencies[0] ?? null);
  const cashLocal = cashCode ? parseLocal(values.cashText ?? "", cashCode) : null;

  const categoryName = newCategory?.name.trim() || categories.find((c) => c.id === values.categoryId)?.name || "";
  const askDebt = !paidCash && debts.length > 0 && (looksLikeDebt(categoryName) || Boolean(initial.debtId));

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
      accountLabel: values.accountLabel,
      notes: values.notes,
      ...(repeat && !editing && !paidCash ? { repeat } : {}),
      ...(trips.length > 0 ? { trip: values.trip ?? "auto" } : {}),
      // Which debt?: the pick (or None) while the row shows; an edit that leaves the debt category unlinks it.
      ...(askDebt ? { debtId: values.debtId ?? null } : initial.debtId ? { debtId: null } : {}),
    };
    const checked = validateExpense(raw, today, i18n);
    if (!checked.ok) return setError({ message: checked.error, field: checked.field });
    setError(null);
    if (recurring && checked.input.amountPence !== fmt.parse(initial.amountText)) return setAskingScope(raw);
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
    const categoryName = newCategory?.name.trim() || categories.find((c) => c.id === values.categoryId)?.name || values.name.trim();
    const name = values.name.trim();
    startSaving(async () => {
      const result = await addAnother(raw);
      if ("error" in result) return setError({ message: result.error, field: result.field });
      const { id, safePerDayPence, until } = result.saved;
      setToast({
        id,
        name,
        title: f.savedLine(categoryName, fmt.money(amountPence)),
        detail: safePerDayPence !== null && until ? f.spendUntil(fmt.money(safePerDayPence), fmt.dayMonth(until)) : null,
      });
      // Ready for the next one: same category, date and way of paying.
      setValues((v) => ({ ...v, name: "", amountText: "", cashText: "", notes: "", accountLabel: "" }));
      setRepeat(null);
      formRef.current?.querySelector<HTMLInputElement>('input[inputmode]')?.focus();
    });
  }

  function undoLast() {
    const last = toast;
    if (!last || !undo) return;
    startSaving(async () => {
      const result = await undo(last.id);
      if (result.error) return setError({ message: result.error });
      setToast({ ...last, title: f.removed(last.name), detail: null, undone: true });
    });
  }

  function chooseScope(amountScope: AmountScope) {
    const raw = askingScope;
    setAskingScope(null);
    if (raw) send({ ...raw, amountScope });
  }

  function confirmChecked() {
    if (!markChecked) return;
    startChecking(async () => {
      const result = await markChecked();
      if (result.error) setError({ message: result.error });
      else router.refresh();
    });
  }

  function confirmDelete() {
    setConfirmingDelete(false);
    if (!remove) return;
    startDeleting(async () => {
      const result = await remove();
      if (result) setError({ message: result.error });
    });
  }

  const title = editing ? f.editTitle : f.addTitle;
  /** "Today, 12 Dec", "Tomorrow, 13 Dec", or "Thu 10 Dec". */
  const dateRange = expenseDateRange(today);

  return (
    <form
      ref={formRef}
      onSubmit={submit}
      noValidate
      aria-labelledby="expense-form-title"
      className={`mx-auto flex w-full max-w-phone flex-col gap-4 px-4 pb-4 md:max-w-xl md:rounded-md md:bg-card md:p-8 md:shadow-float ${inTabs ? "pt-5 md:mb-10" : "pt-4 md:my-10"}`}
    >
      {inTabs ? (
        <h1 id="expense-form-title" className="sr-only">
          {title}
        </h1>
      ) : (
        <div className="flex items-center justify-between gap-3">
          <IconButton icon="close" label={f.close} onClick={() => router.push(returnTo)} />
          <h1 id="expense-form-title" className="text-body font-semibold text-text md:text-title">
            {title}
          </h1>
          <span aria-hidden="true" className="size-11" />
        </div>
      )}

      {error && !error.field ? (
        <div role="alert">
          <Notice tone="danger">{error.message}</Notice>
        </div>
      ) : null}

      {unchecked && markChecked ? (
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="flex-1">
            <Notice tone="warning">{f.autoAdded}</Notice>
          </div>
          <Button variant="secondary" onClick={confirmChecked} disabled={busy}>
            {checking ? f.marking : f.markChecked}
          </Button>
        </div>
      ) : null}

      {paidCash ? (
        cashCode ? (
          <div className="flex flex-col gap-3">
            <AmountInput
              key={`cash-${cashCode}`}
              label={f.amount}
              size="hero"
              hint={f.tapToType}
              code={cashCode}
              value={values.cashText ?? ""}
              onChange={(cashText) => update({ cashText }, "amount")}
              error={fieldError("amount")}
            />
            <CashPreview sources={cashSources[cashCode] ?? []} code={cashCode} local={cashLocal} />
          </div>
        ) : (
          <div className="flex flex-col items-start gap-3 rounded-md bg-card-raised p-4">
            <p className="text-body text-text">{m.cash.noCash}</p>
            {fieldError("amount") ? (
              <p role="alert" className="text-body text-danger-fg">
                {fieldError("amount")}
              </p>
            ) : null}
            <ButtonLink href="/expenses/cash/new" variant="secondary" icon="plus">
              {m.cash.takeOut}
            </ButtonLink>
          </div>
        )
      ) : (
        <AmountInput
          label={f.amount}
          size="hero"
          hint={f.tapToType}
          value={values.amountText}
          onChange={(amountText) => update({ amountText }, "amount")}
          error={fieldError("amount")}
          autoFocus={!editing}
        />
      )}

      <div className="flex flex-col gap-4">
        <TextField
          label={f.name}
          hideLabel
          value={values.name}
          onChange={(e) => changeName(e.target.value)}
          error={fieldError("name")}
          maxLength={MAX_EXPENSE_NAME_LENGTH}
          autoComplete="off"
          placeholder={f.whatWasIt}
        />

        <CategoryChips
          categories={categories}
          value={newCategory ? NEW_CATEGORY : values.categoryId}
          onChange={chooseCategory}
          newValue={NEW_CATEGORY}
          order={order}
          suggested={suggested}
          error={fieldError("category")}
        />

        {askDebt ? (
          <WhichDebt
            debts={debts}
            value={values.debtId ?? null}
            onChange={(debtId) => update({ debtId }, "debt")}
            amountPence={fmt.parse(values.amountText)}
            categoryName={categoryName}
            error={fieldError("debt")}
          />
        ) : null}

        <DateRow
          label={f.date}
          shown={isIsoDate(values.date) ? fmt.dateLabel(values.date, today) : ""}
          value={values.date}
          onChange={(date) => update({ date }, "date")}
          error={fieldError("date")}
          min={dateRange.min}
          max={dateRange.max}
        />

        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <TextField
              label={f.notes}
              hideLabel
              placeholder={f.notePlaceholder}
              value={values.notes}
              onChange={(e) => update({ notes: e.target.value }, "notes")}
              error={fieldError("notes")}
              maxLength={MAX_NOTES_LENGTH}
              autoComplete="off"
            />
          </div>
          {editing || paidCash ? null : (
            <RepeatFields value={repeat} onChange={setRepeat} />
          )}
        </div>

        {newCategory ? (
          <fieldset className="flex flex-col gap-4 rounded-md border border-border p-4">
            <legend className="px-1 text-caption font-medium text-muted">{f.newCategory.replace("…", "")}</legend>
            <TextField
              label={f.categoryName}
              value={newCategory.name}
              onChange={(e) => {
                setNewCategory({ ...newCategory, name: e.target.value });
                if (error?.field === "newCategory") setError(null);
              }}
              error={fieldError("newCategory")}
              maxLength={MAX_NAME_LENGTH}
              autoComplete="off"
              hint={f.newCategoryHint}
            />
            <RadioSegments
              label={f.needOrWant}
              showLabel
              options={[{ value: "need" as const, label: f.kinds.need }, { value: "want" as const, label: f.kinds.want }]}
              value={newCategory.kind}
              onChange={(kind) => setNewCategory({ ...newCategory, kind })}
            />
          </fieldset>
        ) : null}

        <RowGroup>
          {recurring ? null : (
            <SelectRow
              label={m.cash.paidWith}
              value={values.paidWith ?? "card"}
              onChange={(paidWith) => update({ paidWith: paidWith as "card" | "cash" }, "amount")}
              options={[
                { value: "card", label: m.cash.card },
                { value: "cash", label: m.cash.cashChoice },
              ]}
            />
          )}
          {paidCash && cashCurrencies.length > 0 ? (
            <SelectRow
              label={m.cash.currency}
              value={cashCode ?? ""}
              onChange={(cashCurrency) => update({ cashCurrency }, "amount")}
              options={cashCurrencies.map((code) => ({ value: code, label: code }))}
            />
          ) : null}
          {trips.length > 0 ? (
            <SelectRow
              label={f.trip}
              value={values.trip ?? "auto"}
              onChange={(trip) => update({ trip }, "trip")}
              options={[
                { value: "auto", label: autoTripLabel(m, trips, values.date) },
                ...trips.map((t) => ({ value: t.id, label: t.name })),
                { value: "none", label: f.notInTrip },
              ]}
              hint={f.tripHint}
              error={fieldError("trip")}
            />
          ) : null}
          {funds.length > 0 && !paidCash ? (
            <SelectRow
              label={f.paidFromFund}
              value={fundId ?? ""}
              onChange={(picked) => {
                setFundTouched(true);
                update({ fundId: picked || null }, "fund");
              }}
              options={[{ value: "", label: f.none }, ...funds.map((fund) => ({ value: fund.id, label: fund.name }))]}
              hint={f.fundHint}
              error={fieldError("fund")}
            />
          ) : null}
          <InputRow
            label={f.accountShort}
            value={values.accountLabel}
            onChange={(e) => update({ accountLabel: e.target.value }, "accountLabel")}
            error={fieldError("accountLabel")}
            maxLength={MAX_ACCOUNT_LABEL_LENGTH}
            autoComplete="off"
            placeholder={f.optional}
          />
        </RowGroup>
      </div>

      <FormActions
        primary={{ label: saving ? m.common.saving : inTabs ? f.saveShort : f.save, disabled: busy, onClick: () => (anotherRef.current = false) }}
        secondary={
          addAnother && !editing
            ? { label: f.addAnother, submit: true, disabled: busy, onClick: () => (anotherRef.current = true) }
            : { label: f.cancel, onClick: () => router.push(returnTo), wideOnly: true }
        }
        remove={editing ? { label: deleting ? f.deleting : f.deleteExpense, onClick: () => setConfirmingDelete(true), disabled: busy } : undefined}
      />
      {toast ? (
        <div className="sticky bottom-4 z-10">
          <Toast
            title={toast.title}
            detail={toast.detail}
            action={undo && !toast.undone ? { label: f.undo, onClick: undoLast } : null}
          />
        </div>
      ) : null}

      <EditRecurringPrompt
        open={askingScope !== null}
        name={values.name.trim() || initial.name}
        onChoose={chooseScope}
        onCancel={() => setAskingScope(null)}
      />

      {editing ? (
        <ConfirmDialog
          open={confirmingDelete}
          title={f.deleteTitle}
          body={f.deleteBody}
          confirmLabel={f.delete}
          cancelLabel={f.keepIt}
          tone="danger"
          onConfirm={confirmDelete}
          onCancel={() => setConfirmingDelete(false)}
        />
      ) : null}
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
    return (
      <p className="text-body text-danger-fg" aria-live="polite">
        {c.short(money(left))}
      </p>
    );
  }
  // Cash in the home currency costs what it says.
  if (code === home) return null;
  const rateOf = (id: string) => {
    const s = sources.find((x) => x.id === id);
    return s ? c.rate(`${CURRENCIES[home].symbol}1`, rateText(s.localAmount, s.homeAmount), code) : "";
  };
  if (result.parts.length === 1)
    return (
      <p className="text-body text-muted" aria-live="polite">
        {c.preview(fmt.money(result.home), rateOf(result.parts[0].withdrawalId))}
      </p>
    );
  return (
    <div className="text-body text-muted" aria-live="polite">
      <ul>
        {result.parts.map((p) => (
          <li key={p.withdrawalId}>{c.previewPart(money(p.local), rateOf(p.withdrawalId))}</li>
        ))}
      </ul>
      <p>{c.previewTotal(fmt.money(result.home))}</p>
    </div>
  );
}
