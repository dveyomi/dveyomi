"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useI18n } from "@/i18n/client";
import { deleteRuleAction, pauseAction, resumeAction, saveRuleAction } from "@/app/(app)/expenses/recurring/actions";
import { AmountHero, BottomSheet, Button, DatePickerSheet, Icon, ScreenHeader } from "@/components/ds";
import { addDays } from "@/lib/calc";
import type { RecurringItem } from "@/lib/data/recurring";
import { CategoryLooksProvider, useCategoryLook } from "./CategoryLooks";
import { NameField, PaymentRows, placeError, useChecked, type Field, type Fields, type PaymentOptions } from "./recurringForm";

/**
 * A recurring payment's own screen (E7): the amount and how often, its name, then How often, Next payment,
 * Category, Paid from and Pays off a debt in one card; Pause (or Resume), and Delete beside Save.
 * Save keeps payments already added; a new amount applies from the next one.
 */
export function RecurringPayment({ payment, ...options }: { payment: RecurringItem } & PaymentOptions) {
  return (
    <CategoryLooksProvider categories={options.categories}>
      <PaymentScreen payment={payment} options={options} />
    </CategoryLooksProvider>
  );
}

function PaymentScreen({ payment, options }: { payment: RecurringItem; options: PaymentOptions }) {
  const { fmt, m } = useI18n();
  const f = m.recurring.form;
  const router = useRouter();
  const check = useChecked();
  const [values, setValues] = useState<Fields>({
    amount: fmt.money(payment.currentPence),
    name: payment.name,
    frequency: payment.frequency,
    nextDate: payment.nextDue && payment.nextDue >= options.today ? payment.nextDue : options.today,
    categoryId: payment.categoryId,
    fundId: payment.fundId,
    debtId: payment.debtId,
  });
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [general, setGeneral] = useState<string | null>(null);
  const [sheet, setSheet] = useState<"pause" | "delete" | null>(null);
  const [pauseUntil, setPauseUntil] = useState(addDays(options.today, 30));
  const [pending, start] = useTransition();
  const look = useCategoryLook(values.categoryId ?? "");
  const set = (patch: Partial<Fields>) => setValues((v) => ({ ...v, ...patch }));
  const paused = payment.status.kind === "paused";

  function act(run: () => Promise<{ error?: string; field?: string }>, done: () => void) {
    setGeneral(null);
    start(async () => {
      try {
        const result = await run();
        if (result.error) {
          const placed = placeError(result as Parameters<typeof placeError>[0]);
          setErrors(placed.errors);
          setGeneral(placed.general);
          return;
        }
        done();
      } catch {
        setGeneral(m.recurring.failed);
      }
    });
  }

  function save() {
    const checked = check(values);
    if ("errors" in checked) return setErrors(checked.errors);
    setErrors({});
    act(() => saveRuleAction(payment.id, checked.ok), () => router.push("/expenses/recurring"));
  }

  return (
    <form
      className="flex flex-1 flex-col gap-4"
      aria-busy={pending || undefined}
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <ScreenHeader kind="back" backHref="/expenses/recurring" title={f.detailTitle} />
      <AmountHero
        label={f.amount}
        size="detail"
        value={values.amount}
        onChange={(amount) => set({ amount })}
        caption={m.recurring.upcoming.groups[values.frequency]}
        error={errors.amount}
      />
      <NameField value={values.name} onChange={(name) => set({ name })} error={errors.name} />
      <PaymentRows
        rows={["often", "next", "category", "from", "debt"]}
        look="grouped"
        values={values}
        set={set}
        options={options}
        categoryIcon={look?.icon}
        oftenWords={m.repeat.frequency}
      />
      {errors.next ? <p className="text-caption text-danger-fg">{errors.next}</p> : null}
      <div className="flex">
        <Button
          size="card"
          variant="text"
          className="-ml-4 gap-1.5"
          disabled={pending}
          onClick={() => (paused ? act(() => resumeAction(payment.id), () => router.refresh()) : setSheet("pause"))}
        >
          <Icon name={paused ? "repeat" : "pause"} size="sm" />
          {paused ? f.resume : f.pause}
        </Button>
      </div>
      {general ? (
        <p role="alert" className="text-label text-danger-fg">
          {general}
        </p>
      ) : null}
      <div className="mt-auto flex gap-2.5 pt-4">
        <Button size="bottom" variant="danger" disabled={pending} onClick={() => setSheet("delete")}>
          {f.delete}
        </Button>
        <Button size="bottom" variant="primary" type="submit" className="flex-1" disabled={pending}>
          {pending ? f.saving : f.save}
        </Button>
      </div>

      <DatePickerSheet
        title={f.pauseUntil}
        open={sheet === "pause"}
        onClose={() => {
          setSheet(null);
          act(() => pauseAction(payment.id, pauseUntil), () => router.refresh());
        }}
        today={options.today}
        value={pauseUntil}
        min={addDays(options.today, 1)}
        onChange={setPauseUntil}
      />
      <BottomSheet title={f.deleteTitle(payment.name)} open={sheet === "delete"} onClose={() => setSheet(null)} dismiss="none" role="alertdialog">
        <p className="text-label text-muted">{f.deleteBody}</p>
        <Button
          size="bottom"
          variant="danger"
          className="w-full"
          disabled={pending}
          onClick={() => {
            setSheet(null);
            act(() => deleteRuleAction(payment.id), () => router.push("/expenses/recurring?tab=all"));
          }}
        >
          {f.delete}
        </Button>
        <Button size="bottom" variant="tonal" onClick={() => setSheet(null)}>
          {f.keep}
        </Button>
      </BottomSheet>
    </form>
  );
}
