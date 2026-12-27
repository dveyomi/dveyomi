"use client";

import { useId, useRef } from "react";
import { useI18n } from "@/i18n/client";
import { Icon, PickerGroup } from "@/components/ds";
import type { FormFacts } from "@/lib/formFacts";
import type { OpenedRow } from "@/lib/openedRow";
import type { ExpenseFormValues } from "@/lib/validation/expense";
import { CategoryLooksProvider } from "./CategoryLooks";
import { expenseFormView } from "./expenseFormLogic";
import { CategoryField } from "./CategoryField";
import { DebtField } from "./expenseFormParts";
import { PaidWithField } from "./expenseFormRows";
import { NameLoading, RowLoading } from "./formLoading";

const nothing = () => {};

/**
 * An expense while it loads, from its row and what the app's frame knows (R111): laid out by the form's own
 * expenseFormView, so the same rows show in the same places. Only Repeat and the note are shapes.
 */
export function ExpenseKnown({ name, pence, cash, expense, facts }: { name: string; pence: number; cash: OpenedRow["cash"]; expense: NonNullable<OpenedRow["expense"]>; facts: FormFacts }) {
  const { m, fmt } = useI18n();
  const f = m.expenseForm;
  const labelId = useId();
  const debtLabelId = useId();
  // As the form counts it: what is left before this payment.
  const debts = facts.debts.map((d) => (d.id === expense.debtId ? { ...d, leftPence: d.leftPence + pence } : d));
  const groupRef = useRef<HTMLDivElement>(null);
  const values: ExpenseFormValues = {
    name,
    amountText: fmt.inputText(pence),
    date: expense.date,
    categoryId: expense.categoryId,
    fundId: null,
    accountLabel: "",
    notes: "",
    debtId: expense.debtId,
    paidWith: expense.paidWith,
    ...(cash ? { cashCurrency: cash.currency } : {}),
  };
  const view = expenseFormView({
    m,
    fmt,
    values,
    initial: values,
    editing: true,
    recurring: expense.automatic,
    ...facts,
    debts,
    due: [],
    suggestedId: null,
    newCategory: null,
    fundTouched: true,
    repeat: null,
    different: null,
  });
  const date = fmt.dateLabel(expense.date, facts.today);
  return (
    <CategoryLooksProvider categories={facts.categories}>
      {expense.automatic ? (
        <p className="-mt-2 flex items-center justify-center gap-1.5 text-caption text-muted">
          <Icon name="repeat" size="sm" />
          {f.addedAutomatically}
        </p>
      ) : null}
      <PaidWithField paidWith={view.paidWithRow} currencies={view.cashCurrencies} onPick={nothing} onOpen={nothing} />
      <NameLoading label={f.name} value={name} />
      <CategoryField
        labelId={labelId}
        groupRef={groupRef}
        pills={view.pills}
        chosenId={expense.categoryId}
        newCategory={null}
        suggestion={null}
        suggestedName={undefined}
        name={name}
        error={undefined}
        onChoose={nothing}
        onMore={nothing}
      />
      {view.askDebt ? <DebtField labelId={debtLabelId} debts={debts} chosenId={expense.debtId} hint={view.debtHintText} error={undefined} onChoose={nothing} /> : null}
      {view.paidCash ? (
        <RowLoading icon="calendar" label={f.date} value={date} />
      ) : (
        <PickerGroup>
          <RowLoading look="joined" icon="calendar" label={f.date} value={date} />
          <RowLoading look="joined" icon="repeat" label={m.repeat.label} />
        </PickerGroup>
      )}
      {view.tripRow ? (
        <div className="flex flex-col gap-1.5">
          <RowLoading icon="plane" label={f.trip} value={view.tripRow.value} />
          {view.tripRow.hint ? <p className="px-1 text-caption text-muted">{view.tripRow.hint}</p> : null}
        </div>
      ) : null}
      {view.paidFromRow !== null ? <RowLoading icon="savings" label={f.paidFrom} value={expense.fundName ?? f.spendingMoney} /> : null}
    </CategoryLooksProvider>
  );
}
