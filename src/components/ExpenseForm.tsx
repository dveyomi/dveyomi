"use client";

import { useI18n } from "@/i18n/client";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState, useTransition, type FormEvent } from "react";
import { FormError, markAdded } from "@/components/ds";
import { suggestionFor, type CashSource, type DueItem, type Frequency, type IsoDate, type Suggestion } from "@/lib/calc";
import type { CategoryHints } from "@/lib/data/transactions";
import type { Kind } from "@/lib/validation/budgetEdit";
import { isIsoDate, validateExpense, type AmountScope, type ExpenseField, type ExpenseFormValues } from "@/lib/validation/expense";
import type { AddAnotherResult } from "@/app/(app)/expenses/actions";
import type { DeletedExpense } from "@/lib/data/transactions";
import { CategoryLooksProvider } from "./CategoryLooks";
import { expenseFormView, switchPaidWith, expensePayload, type Category, type DebtOption, type TripOption } from "./expenseFormLogic";
import { CategoryField } from "./CategoryField";
import {
  AmountSection,
  CategorySheet,
  DebtField,
  FormFooter,
  FormHeader,
  NameField,
  NewCategoryFields,
  PickerSheets,
  ScopeSheet,
} from "./expenseFormParts";
import { DetailRows, NoteField, PaidWithField } from "./expenseFormRows";
import { keepExpenseToast } from "./expenseToast";

/** What saving or deleting returns when it fails; on success it navigates away instead. */
type ActionResult = { error: string; field?: ExpenseField } | void;
/** What Delete returns: what its Undo puts back (B1d), or why it failed. */
type DeleteResult = { error: string } | { deleted: DeletedExpense } | void;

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

type Sheet = "more" | "date" | "trip" | "paidWith" | "currency" | "from" | "repeat" | "scope";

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

function Form(props: ExpenseFormProps) {
  const { hints, categories, funds, today, initial, returnTo, save, remove, addAnother, undo } = props;
  const initialRepeat = props.initialRepeat ?? null;
  const debts = props.debts ?? [];
  const trips = props.trips ?? [];
  const recurring = props.recurring ?? false;
  const router = useRouter();
  const editing = remove !== undefined;
  const i18n = useI18n();
  const { m, fmt } = i18n;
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

  const payWith = (to: "card" | "cash", code?: string) => update(switchPaidWith(values, initial, editing, to, code), "amount");

  /** What the form picked from the name (not one you tapped), and why. */
  const [suggestion, setSuggestion] = useState<Suggestion | null>(null);
  const lastByName = useMemo(() => new Map(Object.entries(hints?.lastByName ?? {})), [hints]);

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

  const [fundTouched, setFundTouched] = useState(editing || initial.fundId !== null);
  const [different, setDifferent] = useState<string | null>(null);
  const view = expenseFormView({
    m,
    fmt,
    values,
    initial,
    editing,
    recurring,
    categories,
    funds,
    debts,
    trips,
    cashSources: props.cashSources ?? {},
    due: props.due ?? [],
    usage: hints?.usage ?? {},
    suggestedId: suggestion?.categoryId ?? null,
    newCategory,
    fundTouched,
    repeat,
    different,
  });
  const { paidCash, cashCode, cashLocal, fund, countsAs, categoryName } = view;

  function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    const raw = expensePayload({
      values,
      initial,
      editing,
      paidCash,
      cashCode,
      cashLocal,
      amountPence: view.amountPence,
      newCategory,
      fundId: fund.fundId,
      repeat,
      initialRepeat,
      countsAs,
      hasTrips: trips.length > 0,
      askDebt: view.askDebt,
    });
    const checked = validateExpense(raw, today, i18n);
    if (!checked.ok) return setError({ message: checked.error, field: checked.field });
    if (!paidCash && fund.short) return setError({ message: f.fundShort(fund.short.name, fmt.money(Math.max(fund.short.balancePence, 0))), field: "fund" });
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

  function sendAnother(raw: Record<string, unknown>, savedPence: number) {
    if (!addAnother) return;
    const what = categoryName || values.name.trim();
    startSaving(async () => {
      const result = await addAnother(raw);
      if ("error" in result) return setError({ message: result.error, field: result.field });
      const { id, safePerDayPence, until } = result.saved;
      markAdded([id]);
      setToast({
        id,
        message: f.savedLine(fmt.money(savedPence), what),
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
    if (!toast || !undo) return;
    formRef.current?.querySelector<HTMLInputElement>("input[inputmode]")?.focus();
    startSaving(async () => {
      const result = await undo(toast.id);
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

  return (
    <form ref={formRef} onSubmit={submit} noValidate aria-busy={busy || undefined} className="flex flex-1 flex-col gap-4">
      <FormHeader inTabs={props.inTabs ?? false} editing={editing} returnTo={returnTo} onClose={() => router.push(returnTo)} />

      {error && !error.field ? <FormError>{error.message}</FormError> : null}

      <AmountSection
        value={view.amountValue}
        editing={editing}
        automatic={props.automatic ?? false}
        paidCash={paidCash}
        cashCode={cashCode}
        cashLocal={cashLocal}
        sources={view.cashSourcesNow}
        error={fieldError("amount")}
        onChange={(text) => update(paidCash ? { cashText: text } : { amountText: text }, "amount")}
      >
        <PaidWithField paidWith={view.paidWithRow} currencies={view.cashCurrencies} onPick={payWith} onOpen={() => setSheet("paidWith")} />
      </AmountSection>

      <NameField
        value={values.name}
        error={fieldError("name")}
        countsAs={countsAs}
        onChange={changeName}
        onDifferent={() => countsAs && setDifferent(`${countsAs.ruleId}|${countsAs.date}`)}
      />

      <CategoryField
        labelId={categoryLabelId}
        groupRef={categoryRef}
        pills={view.pills}
        chosenId={values.categoryId}
        newCategory={newCategory}
        suggestion={suggestion}
        suggestedName={view.suggestedName}
        name={values.name}
        error={fieldError("category")}
        onChoose={chooseCategory}
        onMore={() => setSheet("more")}
      />

      {newCategory ? (
        <NewCategoryFields
          value={newCategory}
          error={fieldError("newCategory")}
          onChange={(next, nameChanged) => {
            setNewCategory(next);
            if (nameChanged && error?.field === "newCategory") setError(null);
          }}
        />
      ) : null}

      {view.askDebt ? (
        <DebtField
          labelId={debtLabelId}
          debts={debts}
          chosenId={values.debtId}
          hint={view.debtHintText}
          error={fieldError("debt")}
          onChoose={(debtId) => update({ debtId }, "debt")}
        />
      ) : null}

      <DetailRows
        dateLabel={isIsoDate(values.date) ? fmt.dateLabel(values.date, today) : ""}
        canRepeat={!paidCash}
        repeat={repeat}
        trip={view.tripRow}
        paidFrom={view.paidFromRow}
        errorFor={fieldError}
        onOpen={setSheet}
      />

      <NoteField value={values.notes} error={fieldError("notes")} onChange={(notes) => update({ notes }, "notes")} />

      <FormFooter
        toast={toast}
        onUndo={undo ? undoLast : undefined}
        onCloseToast={(id) => setToast((t) => (t?.id === id ? null : t))}
        editing={editing}
        canAddAnother={addAnother !== undefined}
        busy={busy}
        saving={saving}
        deleting={deleting}
        onDelete={deleteNow}
        onSubmitKind={(another) => (anotherRef.current = another)}
      />

      <CategorySheet
        open={sheet === "more"}
        onClose={close}
        byName={view.byName}
        chosenId={values.categoryId}
        newCategory={newCategory}
        onChoose={chooseCategory}
        onNew={startNewCategory}
      />

      <PickerSheets
        sheet={sheet}
        onClose={close}
        today={today}
        values={values}
        trips={trips}
        autoTripName={view.autoTripName}
        cashCurrencies={view.cashCurrencies}
        paidWithValue={view.paidWithValue}
        funds={funds}
        fundId={fund.fundId}
        repeat={repeat}
        onChange={update}
        onPaidWith={payWith}
        onFund={(id) => {
          setFundTouched(true);
          update({ fundId: id }, "fund");
        }}
        onRepeat={setRepeat}
      />

      <ScopeSheet
        name={values.name.trim() || initial.name}
        open={sheet === "scope"}
        onClose={() => {
          setAskingScope(null);
          close();
        }}
        onChoose={chooseScope}
      />
    </form>
  );
}
