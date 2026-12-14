"use client";

import { useI18n } from "@/i18n/client";
import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { AmountInput, DateRangeRow, FormActions, InputRow, Notice, RowGroup, ToggleRow } from "@/components/ui";
import { focusRing } from "@/components/ui/focus";
import { daysBetween, flagFor, knownCostsPence, tripPlan } from "@/lib/calc";
import type { TripCostInput } from "@/lib/validation/trip";
import { FlagSheet, TripCostSheet, TripFlag } from "./TripPlanParts";
import { isIsoDate } from "@/lib/validation/expense";
import { MAX_NAME_LENGTH } from "@/lib/validation/common";
import { validateTrip, type TripField } from "@/lib/validation/trip";

export type TripFormValues = {
  name: string;
  place: string;
  startDate: string;
  endDate: string;
  /** The flag shown; undefined follows the name. */
  flag?: string | null;
  /** The budget in pence, or null for a trip that is only tracked. */
  budgetPence?: number | null;
};
type Result = { error: string; field?: TripField } | void;

type TripFormProps = {
  initial: TripFormValues;
  /** Saves the typed values (the server checks them again); returns a problem, or navigates/refreshes on success. */
  save: (raw: TripFormValues & { costs?: TripCostInput[] }) => Promise<Result>;
  submitLabel: string;
  /** A button beside Save, e.g. Cancel: a link, or a click (closing a sheet). */
  secondary?: { label: string; href?: string; onClick?: () => void };
  /** Called after a save that returned no problem (the edit sheet closes). */
  onSaved?: () => void;
  /** New trips: known costs are added here; an existing trip's costs are on its screen. */
  allowCosts?: boolean;
  /** Opened from "Set a budget": the budget switch starts on, ready for an amount. */
  startWithBudget?: boolean;
};

/**
 * A trip's name, place (typed text, e.g. Taipei) and dates (§5.12). Checks the
 * values before sending; a refusal from the server, such as an overlap with
 * another trip, is shown on its field.
 */
export function TripForm({ initial, save, submitLabel, secondary, onSaved, allowCosts = false, startWithBudget = false }: TripFormProps) {
  const i18n = useI18n();
  const { m, fmt } = i18n;
  const t_ = m.trips;
  const [values, setValues] = useState(initial);
  const [pickedFlag, setPickedFlag] = useState<string | null | undefined>(initial.flag === undefined ? undefined : initial.flag);
  const [choosingFlag, setChoosingFlag] = useState(false);
  const [budgetOn, setBudgetOn] = useState(startWithBudget || Boolean(initial.budgetPence));
  const [budgetText, setBudgetText] = useState(initial.budgetPence ? fmt.inputText(initial.budgetPence) : "");
  const [costs, setCosts] = useState<TripCostInput[]>([]);
  const [addingCost, setAddingCost] = useState(false);
  const flag = pickedFlag !== undefined ? pickedFlag : flagFor(values.name);
  const budgetPence = budgetOn ? fmt.parseOptional(budgetText) || null : null;
  const datesOk = isIsoDate(values.startDate) && isIsoDate(values.endDate) && values.endDate >= values.startDate;
  const plan = budgetPence && datesOk ? tripPlan({ budgetPence, costs, start: values.startDate, end: values.endDate }, 0, values.startDate) : null;
  const [error, setError] = useState<{ message: string; field?: TripField } | null>(null);
  const [saving, startSaving] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (error?.field) formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [error]);

  const fieldError = (field: TripField) => (error?.field === field ? error.message : null);
  function update(patch: Partial<TripFormValues>, field: TripField) {
    setValues((v) => ({ ...v, ...patch }));
    if (error?.field === field || (error?.field && field.endsWith("Date") && error.field.endsWith("Date"))) setError(null);
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    const raw = { ...values, flag, budgetPence, ...(allowCosts && budgetPence ? { costs } : {}) };
    const checked = validateTrip(raw, i18n);
    if (!checked.ok) return setError({ message: checked.error, field: checked.field });
    if (budgetOn && !budgetPence) return setError({ message: m.tripChecks.budget, field: "budget" });
    setError(null);
    startSaving(async () => {
      const result = await save(raw);
      if (result) setError({ message: result.error, field: result.field });
      else onSaved?.();
    });
  }

  const fieldName = error?.field;
  const rangeError =
    error && (fieldName === "startDate" || fieldName === "endDate") ? { field: fieldName === "startDate" ? ("start" as const) : ("end" as const), message: error.message } : null;
  const shown = (d: string) => (isIsoDate(d) ? fmt.dayMonthYear(d) : "");
  const length = isIsoDate(values.startDate) && isIsoDate(values.endDate) && values.endDate >= values.startDate ? t_.days(daysBetween(values.startDate, values.endDate) + 1) : undefined;

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="flex flex-1 flex-col gap-4">
      {error && !error.field ? (
        <div role="alert">
          <Notice tone="danger">{error.message}</Notice>
        </div>
      ) : null}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-end gap-3">
          <button type="button" onClick={() => setChoosingFlag(true)} aria-label={flag ? t_.flagButton(flag) : t_.flagButton("✈")} className={`mb-0.5 rounded-pill ${focusRing}`}>
            <TripFlag flag={flag} size="lg" />
          </button>
          <div className="min-w-0 flex-1">
            <RowGroup>
              <InputRow
                label={t_.name}
                value={values.name}
                onChange={(e) => update({ name: e.target.value }, "name")}
                error={fieldError("name")}
                maxLength={MAX_NAME_LENGTH}
                autoComplete="off"
                placeholder={t_.namePlaceholder}
              />
            </RowGroup>
          </div>
        </div>
        <p className="text-caption text-muted">{t_.flagHint}</p>
      </div>
      <DateRangeRow
        labels={{ starts: t_.starts, ends: t_.ends }}
        start={values.startDate}
        end={values.endDate}
        shownStart={shown(values.startDate)}
        shownEnd={shown(values.endDate)}
        summary={length}
        onChange={({ start, end }) => update({ startDate: start, endDate: end }, start !== values.startDate ? "startDate" : "endDate")}
        error={rangeError}
      />
      <p className="rounded-md border border-accent-fg/20 bg-accent-tint px-3.5 py-3 text-label text-accent-tint-ink">{t_.datesNote}</p>
      <RowGroup>
        <ToggleRow label={t_.setBudget} description={t_.setBudgetHint} checked={budgetOn} onChange={setBudgetOn} />
      </RowGroup>
      {budgetOn ? (
        <div className="flex flex-col gap-4">
          <AmountInput label={t_.budgetLabel} value={budgetText} onChange={(t) => { setBudgetText(t); if (error?.field === "budget") setError(null); }} error={fieldError("budget")} />
          {allowCosts ? (
            <section className="flex flex-col gap-2">
              <h2 className="text-caption font-semibold text-muted">{t_.knownCostsStep}</h2>
              {costs.length > 0 ? (
                <ul aria-label={t_.knownCosts} className="rounded-md bg-card [&>*+*]:border-t [&>*+*]:border-border">
                  {costs.map((c, i) => (
                    <li key={`${c.name}-${i}`} className="flex items-center gap-3 px-3.5 py-2.5">
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate text-row font-medium text-text">{c.name}</span>
                        <span className="text-caption text-muted">{c.booked ? t_.booked : t_.estimate}</span>
                      </span>
                      <span className="text-row font-semibold tabular-nums">{fmt.money(c.booked && c.paidPence !== null ? c.paidPence : c.plannedPence)}</span>
                      <button type="button" aria-label={t_.removeCost(c.name)} onClick={() => setCosts((all) => all.filter((_, j) => j !== i))} className={`flex size-11 items-center justify-center rounded-pill text-muted ${focusRing}`}>
                        ×
                      </button>
                    </li>
                  ))}
                  {costs.length > 1 ? (
                    <li className="flex items-center justify-between px-3.5 py-2.5 text-row font-semibold">
                      <span>{t_.knownCostsTotal}</span>
                      <span className="tabular-nums">{fmt.money(knownCostsPence(costs))}</span>
                    </li>
                  ) : null}
                </ul>
              ) : null}
              <button type="button" onClick={() => setAddingCost(true)} className={`flex h-11 items-center self-start rounded-pill px-1 text-row font-semibold text-accent-fg ${focusRing}`}>
                {t_.addCost}
              </button>
            </section>
          ) : null}
          {plan ? (
            <section className="flex flex-col gap-1 rounded-md bg-card px-3.5 py-3">
              <h2 className="text-caption font-semibold text-muted">{t_.spendingStep}</h2>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-row font-semibold text-text">{t_.spendingMoney}</span>
                <span className="text-row font-semibold tabular-nums">{fmt.money(plan.spendingPence)}</span>
              </div>
              <span className="self-end text-caption text-muted tabular-nums">{t_.aDay(fmt.money(plan.perDayPence))}</span>
              <p className="text-caption text-muted">{t_.spendingSum(fmt.moneyTrim(budgetPence ?? 0), fmt.moneyTrim(plan.knownPence), plan.days)}</p>
            </section>
          ) : null}
        </div>
      ) : null}
      {choosingFlag ? (
        <FlagSheet
          onClose={() => setChoosingFlag(false)}
          onPick={(f) => {
            setPickedFlag(f);
            setChoosingFlag(false);
          }}
        />
      ) : null}
      {addingCost ? (
        <TripCostSheet
          onClose={() => setAddingCost(false)}
          onSave={(c) => {
            setCosts((all) => [...all, c]);
            setAddingCost(false);
          }}
        />
      ) : null}
      <FormActions primary={{ label: submitLabel, busy: saving, busyLabel: m.common.saving }} secondary={secondary ? { ...secondary, wideOnly: !secondary.onClick } : undefined} />
    </form>
  );
}
