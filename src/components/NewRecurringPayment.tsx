"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useI18n } from "@/i18n/client";
import { createRuleAction } from "@/app/(app)/expenses/recurring/actions";
import { AmountHero, Button, CategoryPill, Icon, ListPickerSheet, ScreenHeader } from "@/components/ds";
import { suggestCategory } from "@/lib/calc/suggestCategory";
import { CategoryLooksProvider, useCategoryLook } from "./CategoryLooks";
import { NameField, PaymentRows, placeError, useChecked, type CategoryInfo, type Field, type Fields, type PaymentOptions } from "./recurringForm";

/** How many category pills show before More (R43). */
const PILLS = 4;

type Props = PaymentOptions & {
  /** This budget's count of expenses per category: the pills go most used first. */
  usage: Record<string, number>;
  /** Each name's last category, for the suggestion. */
  lastByName?: Record<string, string>;
  /** From a suggestion on the first visit (E5): "Council tax". */
  initialName?: string;
};

function Pill({ category, selected, onClick }: { category: CategoryInfo; selected: boolean; onClick: () => void }) {
  const look = useCategoryLook(category.id);
  return <CategoryPill name={category.name} icon={look?.icon ?? "tag"} colour={look?.series ?? "other"} selected={selected} onClick={onClick} />;
}

/**
 * New recurring payment (E8): Close and the title; the amount (tap to change); Name; Category pills with the
 * suggestion first and More; How often, Next payment and Paid from; one line on what happens; Add payment.
 */
export function NewRecurringPayment(props: Props) {
  return (
    <CategoryLooksProvider categories={props.categories}>
      <NewPayment {...props} />
    </CategoryLooksProvider>
  );
}

function NewPayment({ usage, lastByName = {}, initialName = "", ...options }: Props) {
  const { fmt, m } = useI18n();
  const f = m.recurring.form;
  const router = useRouter();
  const check = useChecked();
  const [values, setValues] = useState<Fields>({
    amount: "",
    name: initialName,
    frequency: "monthly",
    nextDate: options.today,
    categoryId: null,
    fundId: null,
    debtId: null,
  });
  const [picked, setPicked] = useState(false);
  const [more, setMore] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [general, setGeneral] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const set = (patch: Partial<Fields>) => setValues((v) => ({ ...v, ...patch }));

  const suggested = suggestCategory(values.name, new Map(Object.entries(lastByName)), options.categories);
  const categoryId = picked ? values.categoryId : (suggested ?? values.categoryId);
  const byUse = options.categories.toSorted((a, b) => (usage[b.id] ?? 0) - (usage[a.id] ?? 0));
  const first = [categoryId, suggested].filter((id): id is string => id !== null);
  const pills = [...first.map((id) => options.categories.find((c) => c.id === id)!).filter(Boolean), ...byUse]
    .filter((c, i, all) => all.findIndex((x) => x.id === c.id) === i)
    .slice(0, PILLS);
  const showSuggested = suggested !== null && categoryId === suggested && values.name.trim() !== "";

  function pick(id: string) {
    setPicked(true);
    set({ categoryId: id });
  }

  function add() {
    const checked = check({ ...values, categoryId });
    if ("errors" in checked) return setErrors(checked.errors);
    setErrors({});
    setGeneral(null);
    start(async () => {
      try {
        const result = await createRuleAction(checked.ok);
        if (result.error) {
          const placed = placeError(result);
          setErrors(placed.errors);
          setGeneral(placed.general);
          return;
        }
        router.push("/expenses/recurring");
      } catch {
        setGeneral(m.recurring.failed);
      }
    });
  }

  return (
    <form
      className="flex flex-1 flex-col gap-4"
      aria-busy={pending || undefined}
      onSubmit={(e) => {
        e.preventDefault();
        add();
      }}
    >
      <ScreenHeader kind="close" title={f.newTitle} onClose={() => router.push("/expenses/recurring")} />
      <AmountHero
        label={f.amount}
        size="form"
        value={values.amount}
        placeholder={fmt.money(0)}
        onChange={(amount) => set({ amount })}
        caption={f.tapToChange}
        error={errors.amount}
      />
      <NameField value={values.name} onChange={(name) => set({ name })} error={errors.name} />
      <div className="flex flex-col gap-2">
        <span id="new-recurring-category" className="text-label font-semibold text-muted">
          {f.category}
        </span>
        <div role="group" aria-labelledby="new-recurring-category" className="flex flex-wrap gap-2">
          {pills.map((c) => (
            <Pill key={c.id} category={c} selected={c.id === categoryId} onClick={() => pick(c.id)} />
          ))}
          <CategoryPill name={f.more} icon="more" colour="other" onClick={() => setMore(true)} />
        </div>
        {showSuggested ? (
          <p className="flex items-center gap-1.5 text-caption text-accent-fg">
            <Icon name="tag" size="sm" />
            {f.suggested(values.name.trim())}
          </p>
        ) : null}
        {errors.category ? <p className="text-caption text-danger-fg">{errors.category}</p> : null}
      </div>
      <PaymentRows rows={["often", "next", "from"]} look="field" values={values} set={set} options={options} oftenWords={m.recurring.upcoming.groups} />
      {errors.next ? <p className="text-caption text-danger-fg">{errors.next}</p> : null}
      <p className="-mt-1 px-1 text-caption text-muted">{f.explain}</p>
      {general ? (
        <p role="alert" className="text-label text-danger-fg">
          {general}
        </p>
      ) : null}
      <div className="mt-auto pt-4">
        <Button size="bottom" variant="primary" type="submit" disabled={pending}>
          {pending ? f.adding : f.add}
        </Button>
      </div>
      <ListPickerSheet
        title={f.allCategories}
        open={more}
        onClose={() => setMore(false)}
        options={options.categories.map((c) => ({ value: c.id, name: c.name }))}
        value={categoryId ?? ""}
        onChange={pick}
      />
    </form>
  );
}
