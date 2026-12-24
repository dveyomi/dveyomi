"use client";

import type { RefObject } from "react";
import { useI18n } from "@/i18n/client";
import { AmountHero, BottomSheet, Button, CategoryPill, DatePickerSheet, FieldError, FormError, Icon, ListPickerSheet, PickerRow, ScreenHeader, SegmentedControl, TextInput, Tip, Toast } from "@/components/ds";
import { allocateCash, rateText, type CashSource, type DueItem, type Frequency, type IsoDate, type Suggestion } from "@/lib/calc";
import { formatLocal, symbolOf } from "@/lib/cashCurrency";
import { CURRENCIES } from "@/lib/locale";
import type { Kind } from "@/lib/validation/budgetEdit";
import { MAX_NAME_LENGTH } from "@/lib/validation/common";
import { expenseDateRange, FREQUENCIES, isIsoDate, MAX_EXPENSE_NAME_LENGTH, MAX_NOTES_LENGTH, type AmountScope, type ExpenseField, type ExpenseFormValues } from "@/lib/validation/expense";
import { useCategoryLook } from "./CategoryLooks";
import { tripName, type Category, type DebtOption, type TripOption } from "./expenseFormLogic";

/** The expense form's sections and sheets (ExpenseForm.tsx), each drawn from what the form passes in. */

function Pill({ category, selected, onClick }: { category: Category; selected: boolean; onClick: () => void }) {
  const look = useCategoryLook(category.id);
  return <CategoryPill name={category.name} icon={look?.icon ?? "tag"} colour={look?.series ?? "other"} selected={selected} onClick={onClick} />;
}

type NewCategory = { name: string; kind: Kind };

/** Category: four pills (the suggestion first), New category while one is being made, More; then why it was suggested. */
export function CategoryField({
  labelId,
  groupRef,
  pills,
  chosenId,
  newCategory,
  suggestion,
  suggestedName,
  name,
  error,
  onChoose,
  onMore,
}: {
  labelId: string;
  groupRef: RefObject<HTMLDivElement | null>;
  pills: Category[];
  chosenId: string | null;
  newCategory: NewCategory | null;
  suggestion: Suggestion | null;
  suggestedName: string | undefined;
  name: string;
  error: string | undefined;
  onChoose: (id: string) => void;
  onMore: () => void;
}) {
  const f = useI18n().m.expenseForm;
  return (
    <div className="flex flex-col gap-2">
      <span id={labelId} className="text-label font-semibold text-muted">
        {f.category}
      </span>
      <div ref={groupRef} role="group" aria-labelledby={labelId} tabIndex={-1} className="flex flex-wrap gap-2 rounded-field outline-none">
        {pills.map((c) => (
          <Pill key={c.id} category={c} selected={!newCategory && c.id === chosenId} onClick={() => onChoose(c.id)} />
        ))}
        {newCategory ? <CategoryPill name={f.newCategoryShort} icon="plus" colour="brand" selected onClick={onMore} /> : null}
        <CategoryPill name={f.more} icon="more" colour="other" onClick={onMore} />
      </div>
      {suggestion && suggestedName ? (
        <p className="flex items-center gap-1.5 text-caption text-accent-fg">
          <Icon name="history" size="sm" />
          {suggestion.why === "history" ? f.suggestedHistory(suggestedName, name.trim()) : f.suggestedWord(suggestion.word)}
        </p>
      ) : null}
      <FieldError announce>{error}</FieldError>
    </div>
  );
}

/** New category's name and Need or Want, in a box under the pills. */
export function NewCategoryFields({ value, error, onChange }: { value: NewCategory; error: string | undefined; onChange: (next: NewCategory, nameChanged: boolean) => void }) {
  const f = useI18n().m.expenseForm;
  return (
    <fieldset className="flex flex-col gap-3 rounded-field border border-border-field bg-card p-3.5">
      <legend className="sr-only">{f.newCategoryShort}</legend>
      <TextInput
        label={f.categoryName}
        placeholder={f.categoryName}
        value={value.name}
        onChange={(e) => onChange({ ...value, name: e.target.value }, true)}
        error={error}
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
        value={value.kind}
        onChange={(kind) => onChange({ ...value, kind }, false)}
      />
      <p className="text-caption text-muted">{f.newCategoryHint}</p>
    </fieldset>
  );
}

/** Which debt?: a pill per debt still being paid, then None, and a line saying what this payment does. */
export function DebtField({
  labelId,
  debts,
  chosenId,
  hint,
  error,
  onChoose,
}: {
  labelId: string;
  debts: DebtOption[];
  chosenId: string | null | undefined;
  hint: string;
  error: string | undefined;
  onChoose: (id: string | null) => void;
}) {
  const { m } = useI18n();
  return (
    <div className="flex flex-col gap-2">
      <span id={labelId} className="text-label font-semibold text-muted">
        {m.debts.whichDebt}
      </span>
      <div role="group" aria-labelledby={labelId} className="flex flex-wrap gap-2">
        {[...debts.map((x) => ({ id: x.id, name: x.name })), { id: "", name: m.debts.none }].map((x) => (
          <CategoryPill key={x.id || "none"} name={x.name} colour="brand" selected={(chosenId ?? "") === x.id} onClick={() => onChoose(x.id || null)} />
        ))}
      </div>
      <Tip tone="info" plain>
        {hint}
      </Tip>
      <FieldError announce>{error}</FieldError>
    </div>
  );
}

/** The bottom: Add another's toast, then Delete (editing) or Add another (new) beside Save. */
export function FormFooter({
  toast,
  onUndo,
  onCloseToast,
  editing,
  canAddAnother,
  busy,
  saving,
  deleting,
  onDelete,
  onSubmitKind,
}: {
  toast: { id: string; message: string; subline?: string } | null;
  onUndo: (() => void) | undefined;
  onCloseToast: (id: string) => void;
  editing: boolean;
  canAddAnother: boolean;
  busy: boolean;
  saving: boolean;
  deleting: boolean;
  onDelete: () => void;
  /** Which button started the submit: true for Add another. */
  onSubmitKind: (another: boolean) => void;
}) {
  const { m } = useI18n();
  const f = m.expenseForm;
  return (
    <div className="sticky bottom-0 mt-auto flex flex-col gap-3 bg-bg pt-4 pb-4">
      {toast ? <Toast key={toast.id} position="inline" message={toast.message} subline={toast.subline} onUndo={onUndo} onClose={() => onCloseToast(toast.id)} /> : null}
      <div className="flex gap-2.5">
        {editing ? (
          <Button size="bottom" variant="danger" disabled={busy} onClick={onDelete}>
            {deleting ? f.deleting : f.delete}
          </Button>
        ) : canAddAnother ? (
          <Button size="bottom" variant="tonal" hug type="submit" disabled={busy} onClick={() => onSubmitKind(true)}>
            {f.addAnother}
          </Button>
        ) : null}
        <Button size="bottom" variant="primary" type="submit" className="flex-1" disabled={busy} onClick={() => onSubmitKind(false)}>
          {saving ? m.common.saving : f.saveShort}
        </Button>
      </div>
    </div>
  );
}

/** More's sheet: every category under Needs and Wants, then New category. */
export function CategorySheet({
  open,
  onClose,
  byName,
  chosenId,
  newCategory,
  onChoose,
  onNew,
}: {
  open: boolean;
  onClose: () => void;
  byName: Category[];
  chosenId: string | null;
  newCategory: NewCategory | null;
  onChoose: (id: string) => void;
  onNew: () => void;
}) {
  const f = useI18n().m.expenseForm;
  return (
    <BottomSheet title={f.category} open={open} onClose={onClose} dismiss="done">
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
                <Pill key={c.id} category={c} selected={!newCategory && c.id === chosenId} onClick={() => onChoose(c.id)} />
              ))}
            </div>
          </div>
        );
      })}
      <div className="border-t border-border pt-4 pb-4">
        <CategoryPill name={f.newCategoryShort} icon="plus" colour="brand" add onClick={onNew} />
      </div>
    </BottomSheet>
  );
}

/** A recurring payment's changed amount: Just this payment, or This and future payments. */
export function ScopeSheet({ name, open, onClose, onChoose }: { name: string; open: boolean; onClose: () => void; onChoose: (scope: AmountScope) => void }) {
  const { m } = useI18n();
  return (
    <BottomSheet title={m.repeat.changeTitle(name)} description={m.repeat.changeBody} open={open} onClose={onClose} dismiss="none">
      <Button size="bottom" variant="primary" onClick={() => onChoose("this")}>
        {m.repeat.justThis}
      </Button>
      <Button size="bottom" variant="tonal" onClick={() => onChoose("this_and_future")}>
        {m.repeat.thisAndFuture}
      </Button>
    </BottomSheet>
  );
}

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

/** The header: none under the Add screen's tabs, Back when editing, else Close. */
export function FormHeader({ inTabs, editing, returnTo, onClose }: { inTabs: boolean; editing: boolean; returnTo: string; onClose: () => void }) {
  const f = useI18n().m.expenseForm;
  if (inTabs) return null;
  return editing ? <ScreenHeader kind="back" title={f.expenseTitle} backHref={returnTo} /> : <ScreenHeader kind="close" title={f.addTitle} onClose={onClose} />;
}

/**
 * The amount at the top, in cash's currency when paying cash ("NT$", "฿"), else home's (B10 "£12.50"); then
 * Added automatically (R38a), and what cash costs at home or that there is none to pay with.
 */
export function AmountSection({
  value,
  editing,
  automatic,
  paidCash,
  cashCode,
  cashLocal,
  sources,
  error,
  onChange,
}: {
  value: string;
  editing: boolean;
  automatic: boolean;
  paidCash: boolean;
  cashCode: string | null;
  cashLocal: number | null;
  sources: CashSource[];
  error: string | undefined;
  onChange: (text: string) => void;
}) {
  const { m, locale, currency: home } = useI18n();
  const f = m.expenseForm;
  const noCash = paidCash && !cashCode;
  const symbol = paidCash && cashCode ? symbolOf(cashCode, locale) : CURRENCIES[home].symbol;
  return (
    <>
      <AmountHero
        key={paidCash ? `cash-${cashCode}` : "card"}
        label={f.amount}
        size="form"
        value={value}
        symbol={symbol}
        placeholder={`${symbol}0`}
        onChange={onChange}
        caption={editing ? undefined : value.trim() ? f.tapToChange : f.tapToType}
        typingCaption={editing ? undefined : f.typingOnPad}
        error={noCash ? undefined : error}
      />
      {automatic ? (
        <p data-automatic className="-mt-2 flex items-center justify-center gap-1.5 text-caption text-muted">
          <Icon name="repeat" size="sm" />
          {f.addedAutomatically}
        </p>
      ) : null}
      {paidCash && cashCode ? <CashPreview sources={sources} code={cashCode} local={cashLocal} /> : null}
      {noCash ? (
        <Tip tone="amber" action={{ label: m.cash.takeOut, href: "/expenses/cash/new" }}>
          {m.cash.noCash}
        </Tip>
      ) : null}
      {noCash && error ? <FormError>{error}</FormError> : null}
    </>
  );
}

/** Name, and under it the recurring payment it counts as, with "It's a different payment" (C2n). */
export function NameField({
  value,
  error,
  countsAs,
  onChange,
  onDifferent,
}: {
  value: string;
  error: string | undefined;
  countsAs: DueItem | null;
  onChange: (name: string) => void;
  onDifferent: () => void;
}) {
  const { m, fmt } = useI18n();
  const f = m.expenseForm;
  return (
    <div className="flex flex-col gap-2">
      <span aria-hidden="true" className="text-label font-semibold text-muted">
        {f.name}
      </span>
      <TextInput label={f.name} value={value} onChange={(e) => onChange(e.target.value)} error={error} maxLength={MAX_EXPENSE_NAME_LENGTH} autoComplete="off" placeholder={f.whatWasIt} />
      {countsAs ? (
        <Tip tone="info" action={{ label: f.differentPayment, onClick: onDifferent, inline: true }}>
          {f.countsAs(countsAs.name, fmt.shortDate(countsAs.date))}
        </Tip>
      ) : null}
    </div>
  );
}

/** Date, then Trip, Paid with and Paid from when they apply, each opening its sheet. */
export function DetailRows({
  dateLabel,
  trip,
  paidWith,
  paidFrom,
  errorFor,
  onOpen,
}: {
  dateLabel: string;
  trip: { value: string; hint: string | null } | null;
  paidWith: { cash: boolean; value: string } | null;
  paidFrom: string | null;
  errorFor: (field: ExpenseField) => string | undefined;
  onOpen: (sheet: "date" | "trip" | "paidWith" | "from") => void;
}) {
  const { m } = useI18n();
  const f = m.expenseForm;
  return (
    <>
      <div className="flex flex-col gap-1.5">
        <PickerRow icon="calendar" label={f.date} value={dateLabel} onOpen={() => onOpen("date")} />
        <FieldError announce>{errorFor("date")}</FieldError>
      </div>
      {trip ? (
        <div className="flex flex-col gap-1.5">
          <PickerRow icon="plane" label={f.trip} value={trip.value} onOpen={() => onOpen("trip")} />
          {trip.hint ? <p className="px-1 text-caption text-muted">{trip.hint}</p> : null}
          <FieldError announce>{errorFor("trip")}</FieldError>
        </div>
      ) : null}
      {paidWith ? <PickerRow icon={paidWith.cash ? "wallet" : "credit-card"} label={m.cash.paidWith} value={paidWith.value} onOpen={() => onOpen("paidWith")} /> : null}
      {paidFrom !== null ? (
        <div className="flex flex-col gap-1.5">
          <PickerRow icon="savings" label={f.paidFrom} value={paidFrom} onOpen={() => onOpen("from")} />
          <FieldError announce>{errorFor("fund")}</FieldError>
        </div>
      ) : null}
    </>
  );
}

/** Note, with Repeat beside it (not for cash). */
export function NoteAndRepeat({
  notes,
  repeat,
  showRepeat,
  errorFor,
  onNotes,
  onRepeat,
}: {
  notes: string;
  repeat: Frequency | null;
  showRepeat: boolean;
  errorFor: (field: ExpenseField) => string | undefined;
  onNotes: (notes: string) => void;
  onRepeat: () => void;
}) {
  const { m } = useI18n();
  const f = m.expenseForm;
  return (
    <>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <TextInput
            label={f.notePlaceholder}
            placeholder={f.notePlaceholder}
            value={notes}
            onChange={(e) => onNotes(e.target.value)}
            error={errorFor("notes")}
            maxLength={MAX_NOTES_LENGTH}
            autoComplete="off"
          />
        </div>
        {showRepeat ? <CategoryPill name={repeat ? m.repeat.chosen[repeat] : m.repeat.label} icon="repeat" colour="ink" selected={repeat !== null} onClick={onRepeat} /> : null}
      </div>
      <FieldError announce>{errorFor("repeat")}</FieldError>
    </>
  );
}

/** The Date, Trip, Paid with, Paid from and Repeat sheets. */
export function PickerSheets({
  sheet,
  onClose,
  today,
  values,
  trips,
  autoTripName,
  cashCurrencies,
  paidWithValue,
  funds,
  fundId,
  repeat,
  onChange,
  onFund,
  onRepeat,
}: {
  sheet: string | null;
  onClose: () => void;
  today: IsoDate;
  values: ExpenseFormValues;
  trips: TripOption[];
  autoTripName: string;
  cashCurrencies: string[];
  paidWithValue: string;
  funds: { id: string; name: string }[];
  fundId: string | null;
  repeat: Frequency | null;
  onChange: (patch: Partial<ExpenseFormValues>, field: ExpenseField) => void;
  onFund: (id: string | null) => void;
  onRepeat: (repeat: Frequency | null) => void;
}) {
  const { m, fmt } = useI18n();
  const f = m.expenseForm;
  const dateRange = expenseDateRange(today);
  return (
    <>
      <DatePickerSheet
        title={f.date}
        open={sheet === "date"}
        onClose={onClose}
        today={today}
        value={isIsoDate(values.date) ? values.date : today}
        min={dateRange.min}
        max={dateRange.max}
        onChange={(date) => onChange({ date }, "date")}
      />
      {trips.length > 0 ? (
        <ListPickerSheet
          title={f.trip}
          open={sheet === "trip"}
          onClose={onClose}
          options={[
            { value: "auto", name: autoTripName },
            ...trips.map((t) => ({ value: t.id, name: tripName(t), detail: fmt.periodRange(t.startDate, t.endDate) })),
            { value: "none", name: f.notInTrip },
          ]}
          value={values.trip ?? "auto"}
          onChange={(trip) => onChange({ trip }, "trip")}
        />
      ) : null}
      <ListPickerSheet
        title={m.cash.paidWith}
        open={sheet === "paidWith"}
        onClose={onClose}
        options={[
          { value: "card", name: m.cash.card },
          ...(cashCurrencies.length > 0 ? cashCurrencies.map((code) => ({ value: `cash:${code}`, name: f.paidWithCash(code) })) : [{ value: "cash", name: m.cash.cashChoice }]),
        ]}
        value={paidWithValue}
        onChange={(picked) => {
          const [paidWith, code] = picked.split(":");
          onChange({ paidWith: paidWith as "card" | "cash", ...(code ? { cashCurrency: code } : {}) }, "amount");
        }}
      />
      {funds.length > 0 ? (
        <ListPickerSheet
          title={f.paidFrom}
          open={sheet === "from"}
          onClose={onClose}
          options={[{ value: "", name: f.spendingMoney }, ...funds.map((x) => ({ value: x.id, name: x.name }))]}
          value={fundId ?? ""}
          onChange={(picked) => onFund(picked || null)}
        />
      ) : null}
      <ListPickerSheet
        title={m.repeat.label}
        subtitle={f.repeatBody}
        look="check"
        open={sheet === "repeat"}
        onClose={onClose}
        options={[{ value: "never", name: m.repeat.never }, ...FREQUENCIES.map((q) => ({ value: q, name: m.repeat.frequency[q] }))]}
        value={repeat ?? "never"}
        onChange={(picked) => onRepeat(picked === "never" ? null : (picked as Frequency))}
      />
    </>
  );
}
