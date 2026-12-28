"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { useI18n } from "@/i18n/client";
import { Button, PickerGroup, ScreenHeader, SegmentedControl, SkeletonForm, TextInput } from "@/components/ds";
import { localToInputText, symbolOf } from "@/lib/cashCurrency";
import { CURRENCIES } from "@/lib/locale";
import { openedRow, type OpenedRow } from "@/lib/openedRow";
import { safeNext } from "@/lib/safeNext";
import { FREQUENCIES, newExpenseValues } from "@/lib/validation/expense";
import { formFacts, type FormFacts } from "@/lib/formFacts";
import { ExpenseForm } from "./ExpenseForm";
import { ExpenseKnown } from "./ExpenseKnown";
import { AmountLoading, NameLoading, NoteLoading, PillsLoading, RowLoading } from "./formLoading";
import { SavingEntry } from "./SavingEntry";

/**
 * An expense (B10) while it loads: the form with what the tapped row already showed, and shapes for the rest (R111).
 * The address is only known in the browser, so the page's ready-made part has the shapes alone.
 */
export function ExpenseLoading() {
  return (
    <Suspense fallback={<ExpenseShapes row={null} backHref="/expenses" />}>
      <OpenedExpense />
    </Suspense>
  );
}

function OpenedExpense() {
  const path = usePathname();
  const returnTo = useSearchParams().get("returnTo");
  return <ExpenseShapes row={openedRow(path)} backHref={safeNext(returnTo, "/expenses")} />;
}

function ExpenseShapes({ row, backHref }: { row: OpenedRow | null; backHref: string }) {
  const { m, fmt, locale } = useI18n();
  const f = m.expenseForm;
  const facts = formFacts();
  const cash = row?.cash;
  const amount = cash ? localToInputText(cash.amount, cash.currency) : row?.pence !== undefined ? fmt.inputText(row.pence) : undefined;
  return (
    <div className="flex flex-1 flex-col gap-4">
      <ScreenHeader kind="back" title={f.expenseTitle} backHref={backHref} />
      <SkeletonForm>
        <AmountLoading size="form" value={amount} symbol={cash ? symbolOf(cash.currency, locale) : undefined} />
        {row?.expense && facts ? (
          <ExpenseKnown name={row.name} pence={row.pence ?? 0} cash={cash ?? null} expense={row.expense} facts={facts} />
        ) : (
          <>
            <NameLoading label={f.name} value={row?.name} />
            <PillsLoading label={f.category} chosen={row?.category} last={{ name: f.more, icon: "more" }} />
            {cash ? (
              <RowLoading icon="calendar" label={f.date} value={row?.dateLabel} />
            ) : (
              <PickerGroup>
                <RowLoading look="joined" icon="calendar" label={f.date} value={row?.dateLabel} />
                <RowLoading look="joined" icon="repeat" label={m.repeat.label} />
              </PickerGroup>
            )}
            <RowLoading icon="savings" label={f.paidFrom} />
          </>
        )}
        <NoteLoading />
        <div className="sticky bottom-0 mt-auto flex gap-2.5 bg-bg pt-4 pb-4">
          <Button size="bottom" variant="danger" disabled>
            {f.delete}
          </Button>
          <Button size="bottom" variant="primary" className="flex-1" disabled>
            {f.saveShort}
          </Button>
        </div>
      </SkeletonForm>
    </div>
  );
}

/** Add expense (C2), or Saving (C10) with ?entry=saving, while it loads: the form itself, not ready to use yet (R111). */
export function NewExpenseLoading() {
  return (
    <Suspense fallback={<NewScreen saving={false} backHref="/expenses" form={<NewShapes saving={false} />} />}>
      <NewFromLink />
    </Suspense>
  );
}

function NewFromLink() {
  const query = useSearchParams();
  const facts = formFacts();
  const saving = query.get("entry") === "saving";
  const backHref = safeNext(query.get("returnTo"), "/expenses");
  return <NewScreen saving={saving} backHref={backHref} form={facts ? <NewForm saving={saving} facts={facts} query={query} /> : <NewShapes saving={saving} />} />;
}

/** The real form, from what the app's frame has loaded: nothing can be sent from it. */
function NewForm({ saving, facts, query }: { saving: boolean; facts: FormFacts; query: URLSearchParams }) {
  const { categories, debts, trips, today, usage } = facts;
  if (saving) return <SavingEntry funds={facts.funds} trips={trips} today={today} returnTo="" initialFundId={query.get("fund") ?? undefined} />;
  const none = () => Promise.resolve({ error: "" });
  return (
    <ExpenseForm
      {...facts}
      initial={newExpenseValues(Object.fromEntries(query), categories, today, debts, trips)}
      initialRepeat={FREQUENCIES.find((f) => f === query.get("repeat")) ?? null}
      hints={{ usage, lastByName: {} }}
      returnTo=""
      save={none}
      addAnother={none}
      inTabs
    />
  );
}

function NewScreen({ saving, backHref, form }: { saving: boolean; backHref: string; form: ReactNode }) {
  const f = useI18n().m.expenseForm;
  const router = useRouter();
  return (
    <div className="flex flex-1 flex-col gap-4">
      <ScreenHeader kind="close" title={<span className="sr-only">{f.addTitle}</span>} onClose={() => router.push(backHref)} />
      <SkeletonForm>
        <SegmentedControl
          label={f.entryType}
          size="screen"
          value={saving ? "saving" : "expense"}
          onChange={() => {}}
          options={[
            { value: "expense", label: f.entryTypes.expense },
            { value: "saving", label: f.entryTypes.saving },
          ]}
        />
        {form}
      </SkeletonForm>
    </div>
  );
}

/** Before the frame has loaded what the form is laid out from: only the categories, funds and date wait. */
function NewShapes({ saving }: { saving: boolean }) {
  const { m, currency } = useI18n();
  const f = m.expenseForm;
  return (
    <>
        <AmountLoading size="form" placeholder={`${CURRENCIES[currency].symbol}0`} caption={f.tapToType} />
        {saving ? null : <NameLoading label={f.name} placeholder={f.whatWasIt} />}
        <PillsLoading label={saving ? f.intoFund : f.category} last={saving ? { name: f.newFund, icon: "plus" } : { name: f.more, icon: "more" }} />
        {saving ? (
          <RowLoading icon="calendar" label={f.date} />
        ) : (
          <>
            <PickerGroup>
              <RowLoading look="joined" icon="calendar" label={f.date} />
              <RowLoading look="joined" icon="repeat" label={m.repeat.label} />
            </PickerGroup>
            <RowLoading icon="savings" label={f.paidFrom} />
          </>
        )}
        <TextInput size="row" label={f.notePlaceholder} placeholder={f.notePlaceholder} value="" readOnly />
        <div className="sticky bottom-0 mt-auto flex gap-2.5 bg-bg pt-4 pb-4">
          {saving ? null : (
            <Button size="bottom" variant="tonal" hug disabled>
              {f.addAnother}
            </Button>
          )}
          <Button size="bottom" variant="primary" className="flex-1" disabled>
            {saving ? f.setAside : f.saveShort}
          </Button>
        </div>
    </>
  );
}
