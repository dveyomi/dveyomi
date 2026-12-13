"use client";

import { useI18n } from "@/i18n/client";
import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { DateRangeRow, FormActions, InputRow, Notice, RowGroup } from "@/components/ui";
import { daysBetween } from "@/lib/calc";
import { isIsoDate } from "@/lib/validation/expense";
import { MAX_NAME_LENGTH } from "@/lib/validation/common";
import { MAX_PLACE_LENGTH, validateTrip, type TripField } from "@/lib/validation/trip";

export type TripFormValues = { name: string; place: string; startDate: string; endDate: string };
type Result = { error: string; field?: TripField } | void;

type TripFormProps = {
  initial: TripFormValues;
  /** Saves the typed values (the server checks them again); returns a problem, or navigates/refreshes on success. */
  save: (raw: TripFormValues) => Promise<Result>;
  submitLabel: string;
  /** A button beside Save, e.g. Cancel: a link, or a click (closing a sheet). */
  secondary?: { label: string; href?: string; onClick?: () => void };
  /** Called after a save that returned no problem (the edit sheet closes). */
  onSaved?: () => void;
};

/**
 * A trip's name, place (typed text, e.g. Taipei) and dates (§5.12). Checks the
 * values before sending; a refusal from the server, such as an overlap with
 * another trip, is shown on its field.
 */
export function TripForm({ initial, save, submitLabel, secondary, onSaved }: TripFormProps) {
  const i18n = useI18n();
  const { m, fmt } = i18n;
  const t_ = m.trips;
  const [values, setValues] = useState(initial);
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
    const checked = validateTrip(values, i18n);
    if (!checked.ok) return setError({ message: checked.error, field: checked.field });
    setError(null);
    startSaving(async () => {
      const result = await save(values);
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
        <InputRow
          label={t_.place}
          value={values.place}
          onChange={(e) => update({ place: e.target.value }, "place")}
          error={fieldError("place")}
          maxLength={MAX_PLACE_LENGTH}
          autoComplete="off"
          placeholder={t_.placePlaceholder}
        />
      </RowGroup>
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
      <p className="rounded-md border border-accent-fg/20 bg-accent-tint px-3.5 py-3 text-label text-accent-tint-ink">{t_.formNote}</p>
      <FormActions primary={{ label: submitLabel, busy: saving, busyLabel: m.common.saving }} secondary={secondary ? { ...secondary, wideOnly: !secondary.onClick } : undefined} />
    </form>
  );
}
