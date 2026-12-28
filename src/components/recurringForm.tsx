"use client";

import { useState } from "react";
import { useI18n } from "@/i18n/client";
import type { RecurringActionResult } from "@/app/(app)/expenses/recurring/actions";
import { DatePickerSheet, ListCard, ListPickerSheet, PickerGroup, PickerRow, TextInput, type IconName } from "@/components/ds";
import type { Frequency, IsoDate } from "@/lib/calc";
import { FREQUENCIES } from "@/lib/validation/expense";
import { amountRequiredError, MAX_NAME_LENGTH } from "@/lib/validation/common";
import type { Kind } from "@/lib/validation/budgetEdit";

export type CategoryInfo = { id: string; name: string; kind: Kind; icon?: string | null; colour?: string | null };
type Named = { id: string; name: string };
/** What a payment's screen chooses from (E7, E8). */
export type PaymentOptions = { categories: CategoryInfo[]; funds: Named[]; debts: Named[]; today: IsoDate };

export type Fields = {
  amount: string;
  name: string;
  frequency: Frequency;
  nextDate: IsoDate;
  categoryId: string | null;
  fundId: string | null;
  debtId: string | null;
};
export type Field = "amount" | "name" | "next" | "category";
export type Sheet = "often" | "next" | "category" | "from" | "debt";

/** The amount as typed, ignoring a currency sign ("£10.99" or "10.99"). */
const amountText = (text: string) => text.replace(/[^\d.,]/g, "");

/** The fields as the actions take them, or what is wrong, by field. */
export function useChecked() {
  const i18n = useI18n();
  const f = i18n.m.recurring.form;
  return (v: Fields): { ok: { name: string; amountPence: number; categoryId: string; fundId: string | null; debtId: string | null; frequency: Frequency; nextDate: IsoDate } } | { errors: Partial<Record<Field, string>> } => {
    const errors: Partial<Record<Field, string>> = {};
    const amountPence = i18n.fmt.parse(amountText(v.amount));
    if (amountPence === null || amountPence <= 0) errors.amount = amountRequiredError(i18n);
    const name = v.name.trim();
    if (!name) errors.name = f.nameRequired;
    else if (name.length > MAX_NAME_LENGTH) errors.name = f.nameTooLong(MAX_NAME_LENGTH);
    if (!v.categoryId) errors.category = f.chooseCategory;
    if (amountPence === null || Object.keys(errors).length > 0 || !v.categoryId) return { errors };
    return { ok: { name, amountPence, categoryId: v.categoryId, fundId: v.fundId, debtId: v.debtId, frequency: v.frequency, nextDate: v.nextDate } };
  };
}

/** A refusal from the server, under the field it belongs to; anything else as one line. */
export function placeError(result: RecurringActionResult): { errors: Partial<Record<Field, string>>; general: string | null } {
  const field = result.field === "amount" || result.field === "name" || result.field === "next" ? result.field : null;
  return field ? { errors: { [field]: result.error } as Partial<Record<Field, string>>, general: null } : { errors: {}, general: result.error ?? null };
}

/** "Name" over its field: 44 on a payment's screen (E7), 52 among E8's field rows. */
export function NameField({ value, onChange, error, size }: { value: string; onChange: (v: string) => void; error?: string; size?: "full" | "row" }) {
  const f = useI18n().m.recurring.form;
  return (
    <div className="flex flex-col gap-2">
      <span aria-hidden="true" className="text-label font-semibold text-muted">
        {f.name}
      </span>
      <TextInput
        size={size}
        label={f.name}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        maxLength={MAX_NAME_LENGTH}
        autoComplete="off"
        placeholder={f.namePlaceholder}
        error={error}
      />
    </div>
  );
}

/**
 * The picker rows and their sheets. `rows` says which appear and in what order; `look` is "grouped" in E7's
 * card of rows and "field" for E8's rows, whose first two (when it is next due, how often) share a box. How often reads "Monthly" in E7 and "Every month" in E8.
 */
export function PaymentRows({
  rows,
  look,
  values,
  set,
  options,
  categoryIcon,
  oftenWords,
}: {
  rows: Sheet[];
  look: "grouped" | "field";
  values: Fields;
  set: (patch: Partial<Fields>) => void;
  options: PaymentOptions;
  categoryIcon?: IconName;
  oftenWords: Record<Frequency, string>;
}) {
  const { fmt, m } = useI18n();
  const f = m.recurring.form;
  const [open, setOpen] = useState<Sheet | null>(null);
  const close = () => setOpen(null);
  const fundName = options.funds.find((x) => x.id === values.fundId)?.name ?? f.spendingMoney;
  const debtName = options.debts.find((x) => x.id === values.debtId)?.name ?? f.noDebt;
  const categoryName = options.categories.find((c) => c.id === values.categoryId)?.name ?? "";

  const row: Record<Sheet, { icon: IconName; label: string; value: string }> = {
    often: { icon: "repeat", label: f.howOften, value: oftenWords[values.frequency] },
    next: { icon: "calendar", label: f.nextPayment, value: fmt.shortDate(values.nextDate) },
    category: { icon: categoryIcon ?? "tag", label: f.category, value: categoryName },
    from: { icon: look === "grouped" ? "credit-card" : "savings", label: f.paidFrom, value: fundName },
    debt: { icon: "pound", label: f.paysOffDebt, value: debtName },
  };

  const draw = (keys: Sheet[], rowLook: "grouped" | "field" | "joined") =>
    keys.map((key) => <PickerRow key={key} look={rowLook} icon={row[key].icon} label={row[key].label} value={row[key].value} onOpen={() => setOpen(key)} />);

  return (
    <>
      {look === "grouped" ? <ListCard startsWith="row">{draw(rows, look)}</ListCard> : (
        <div className="flex flex-col gap-4">
          <PickerGroup>{draw(rows.slice(0, 2), "joined")}</PickerGroup>
          {draw(rows.slice(2), look)}
        </div>
      )}
      <ListPickerSheet
        title={f.howOften}
        open={open === "often"}
        onClose={close}
        options={FREQUENCIES.map((q) => ({ value: q, name: m.repeat.frequency[q] }))}
        value={values.frequency}
        onChange={(frequency) => set({ frequency })}
      />
      <DatePickerSheet title={f.nextPayment} open={open === "next"} onClose={close} today={options.today} value={values.nextDate} min={options.today} onChange={(nextDate) => set({ nextDate })} />
      <ListPickerSheet
        title={f.category}
        open={open === "category"}
        onClose={close}
        options={options.categories.map((c) => ({ value: c.id, name: c.name }))}
        value={values.categoryId ?? ""}
        onChange={(categoryId) => set({ categoryId })}
      />
      <ListPickerSheet
        title={f.paidFrom}
        open={open === "from"}
        onClose={close}
        options={[{ value: "", name: f.spendingMoney }, ...options.funds.map((x) => ({ value: x.id, name: x.name }))]}
        value={values.fundId ?? ""}
        onChange={(id) => set({ fundId: id || null })}
      />
      <ListPickerSheet
        title={f.paysOffDebt}
        open={open === "debt"}
        onClose={close}
        options={[{ value: "", name: f.noDebt }, ...options.debts.map((x) => ({ value: x.id, name: x.name }))]}
        value={values.debtId ?? ""}
        onChange={(id) => set({ debtId: id || null })}
      />
    </>
  );
}
