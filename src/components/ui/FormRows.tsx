"use client";

import { useId, type ComponentProps, type ComponentPropsWithRef, type ReactNode } from "react";
import { Icon, type IconName } from "./Icon";
import { Toggle } from "./Toggle";

/** White rows in one card with a hairline between, as for a form's options (Paid with, Trip, …). */
export function RowGroup({ children }: { children: ReactNode }) {
  return <div className="flex flex-col rounded-md border border-border-field bg-card [&>*+*]:border-t [&>*+*]:border-border">{children}</div>;
}

/** A switch as a form row (inside a RowGroup): the row's padding around the shared Toggle. */
export function ToggleRow(props: ComponentProps<typeof Toggle>) {
  return (
    <div className="px-3.5 py-1.5">
      <Toggle {...props} />
    </div>
  );
}

const row = "relative flex min-h-12 items-center gap-3 px-3.5 text-row focus-within:outline-2 focus-within:outline-solid focus-within:-outline-offset-2 focus-within:outline-accent-fg first:rounded-t-md last:rounded-b-md";

function Shown({ label, icon, value }: { label: string; icon?: IconName; value: string }) {
  return (
    <>
      <span data-row-label className="flex shrink-0 items-center gap-2 whitespace-nowrap text-muted">
        {icon ? <Icon name={icon} size="sm" /> : null}
        {label}
      </span>
      <span aria-hidden="true" className="ml-auto flex min-w-0 items-center gap-1 font-medium text-text">
        <span className="truncate">{value}</span>
        <span className="text-muted">
          <Icon name="chevron-right" size="sm" />
        </span>
      </span>
    </>
  );
}

type Hints = { hint?: string; error?: string | null };

function Below({ id, hint, error }: Hints & { id: string }) {
  if (error)
    return (
      <p id={`${id}-error`} role="alert" className="px-3.5 pb-2 text-caption text-danger-fg">
        {error}
      </p>
    );
  return hint ? (
    <p id={`${id}-hint`} className="px-3.5 pb-2 text-caption text-muted">
      {hint}
    </p>
  ) : null;
}

const describe = (id: string, { hint, error }: Hints) => (error ? `${id}-error` : hint ? `${id}-hint` : undefined);

type SelectRowProps = Hints & {
  label: string;
  icon?: IconName;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  disabled?: boolean;
};

/** A row showing a label and the chosen option with ›; the phone's own picker opens on tap (a native select over it). */
export function SelectRow({ label, icon, value, onChange, options, hint, error, disabled }: SelectRowProps) {
  const id = useId();
  const chosen = options.find((o) => o.value === value)?.label ?? "";
  return (
    <div>
      <div className={`${row} ${disabled ? "opacity-60" : ""}`}>
        <Shown label={label} icon={icon} value={chosen} />
        <select
          id={id}
          aria-label={label}
          aria-invalid={error ? true : undefined}
          aria-describedby={describe(id, { hint, error })}
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          className="absolute inset-0 cursor-pointer opacity-0"
        >
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
      <Below id={id} hint={hint} error={error} />
    </div>
  );
}

type InputRowProps = Hints & Omit<ComponentPropsWithRef<"input">, "className" | "id" | "style"> & { label: string };

/** A row with a label on the left and the text typed on the right, e.g. Account: Optional. */
export function InputRow({ label, hint, error, ...input }: InputRowProps) {
  const id = useId();
  return (
    <div>
      <div className={row}>
        <label htmlFor={id} className="shrink-0 text-muted">
          {label}
        </label>
        <input
          id={id}
          {...input}
          aria-invalid={error ? true : undefined}
          aria-describedby={describe(id, { hint, error })}
          className="min-w-0 flex-1 bg-transparent text-right font-medium text-text outline-none placeholder:font-medium placeholder:text-muted"
        />
      </div>
      <Below id={id} hint={hint} error={error} />
    </div>
  );
}

type DateRowProps = Hints & {
  label: string;
  /** What the row shows, e.g. "Today, 12 Dec". */
  shown: string;
  value: string;
  onChange: (value: string) => void;
  min?: string;
  max?: string;
  disabled?: boolean;
};

/** A card row with a calendar icon, "Date" and the date with ›; the phone's own date picker opens on tap. */
export function DateRow({ label, shown, value, onChange, min, max, hint, error, disabled }: DateRowProps) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <div className={`${row} rounded-md border bg-card ${error ? "border-danger-fg" : "border-border-field"} ${disabled ? "opacity-60" : ""}`}>
        <Shown label={label} icon="calendar" value={shown} />
        <input
          id={id}
          type="date"
          aria-label={label}
          aria-invalid={error ? true : undefined}
          aria-describedby={describe(id, { hint, error })}
          value={value}
          min={min}
          max={max}
          disabled={disabled}
          required
          onChange={(e) => onChange(e.target.value)}
          className="absolute inset-0 cursor-pointer opacity-0 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:size-full"
        />
      </div>
      <Below id={id} hint={hint} error={error} />
    </div>
  );
}

type DateRangeRowProps = {
  labels: { starts: string; ends: string };
  start: string;
  end: string;
  /** What each row shows, e.g. "Sun 4 Apr". */
  shownStart: string;
  shownEnd: string;
  /** A line under the card, e.g. "15 days". */
  summary?: string;
  onChange: (range: { start: string; end: string }) => void;
  min?: string;
  max?: string;
  error?: { field: "start" | "end"; message: string } | null;
};

const dateInput =
  "absolute inset-0 cursor-pointer opacity-0 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:size-full";

/**
 * A trip's dates as one card of two rows, Starts and Ends, each opening the
 * phone's own date picker, with the length underneath ("15 days").
 */
export function DateRangeRow({ labels, start, end, shownStart, shownEnd, summary, onChange, min, max, error }: DateRangeRowProps) {
  const id = useId();
  const errorId = `${id}-error`;
  const one = (which: "start" | "end") => {
    const bad = error?.field === which;
    return (
      <div className={row}>
        <Shown label={which === "start" ? labels.starts : labels.ends} icon="calendar" value={which === "start" ? shownStart : shownEnd} />
        <input
          type="date"
          aria-label={which === "start" ? labels.starts : labels.ends}
          aria-invalid={bad ? true : undefined}
          aria-describedby={bad ? errorId : undefined}
          value={which === "start" ? start : end}
          min={which === "start" ? min : start || min}
          max={max}
          required
          onChange={(e) => onChange(which === "start" ? { start: e.target.value, end } : { start, end: e.target.value })}
          className={dateInput}
        />
      </div>
    );
  };
  return (
    <div className="flex flex-col gap-1">
      <div className={`flex flex-col rounded-md border bg-card [&>*+*]:border-t [&>*+*]:border-border ${error ? "border-danger-fg" : "border-border-field"}`}>
        {one("start")}
        {one("end")}
      </div>
      {error ? (
        <p id={errorId} role="alert" className="px-3.5 text-caption text-danger-fg">
          {error.message}
        </p>
      ) : summary ? (
        <p className="px-3.5 text-caption text-muted">{summary}</p>
      ) : null}
    </div>
  );
}
