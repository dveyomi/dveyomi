"use client";

import { useId, useState } from "react";
import { useI18n } from "@/i18n/client";
import type { Format } from "@/i18n/format";
import { currencyDecimals, localToInputText, parseLocal, symbolOf } from "@/lib/cashCurrency";
import { CURRENCIES, hasMinorUnit } from "@/lib/locale";
import { amountRequiredError } from "@/lib/validation/common";
import { borderFor, describedBy, FieldShell } from "./field";

export const AMOUNT_ERROR = "Enter an amount greater than £0.00, e.g. 12.50";
export const OPTIONAL_AMOUNT_ERROR = "Enter £0.00 or more, e.g. 12.50";

type AmountInputProps = {
  label: string;
  /** Form field name; the submitted value is integer pence. */
  name?: string;
  /** Initial value in pence (uncontrolled use). */
  defaultPence?: number;
  /** Controlled raw text, e.g. "12.50". Set it to "" to clear the field after saving. */
  value?: string;
  /** Called with the raw text on every edit (pair with `value`). */
  onChange?: (text: string) => void;
  /** Called on every edit with integer pence, or null while the text is not a valid amount. */
  onValueChange?: (pence: number | null) => void;
  hint?: string;
  /** An error from outside (e.g. the server); shown in place of the local one. */
  error?: string | null;
  required?: boolean;
  /** An optional amount: empty or 0 is valid and reads as 0 pence. */
  allowZero?: boolean;
  /** Focus the field when it mounts, e.g. on a screen opened for this one amount. */
  autoFocus?: boolean;
  /**
   * "lg": the figure at display size in a box. "hero": a large centred figure
   * with no box and the hint under it, for a screen built around this one
   * amount (Add expense); its label is read out, not shown.
   */
  size?: "md" | "lg" | "hero";
  /** A cash currency other than the home one (e.g. "THB"): its symbol, decimals and parsing. Amounts stay hundredths. */
  code?: string;
  disabled?: boolean;
};

const sizes = {
  md: { box: "h-16", text: "text-title" },
  lg: { box: "h-20", text: "text-display" },
  hero: { box: "", text: "" },
} as const;

function initialText(fmt: Format, pence?: number) {
  return pence === undefined ? "" : fmt.inputText(pence);
}

export function AmountInput({
  label,
  name,
  defaultPence,
  value,
  onChange,
  onValueChange,
  hint,
  error,
  required,
  allowZero = false,
  autoFocus,
  size = "md",
  code,
  disabled,
}: AmountInputProps) {
  const i18n = useI18n();
  const { fmt, currency } = i18n;
  const local = code && code !== currency ? code : null;
  const parse = local ? (t: string) => parseLocal(t, local) : allowZero ? fmt.parseOptional : fmt.parse;
  const wholeUnits = local ? currencyDecimals(local) === 0 : !hasMinorUnit(currency);
  const id = useId();
  const [ownText, setOwnText] = useState(() =>
    local ? (defaultPence === undefined ? "" : localToInputText(defaultPence, local)) : initialText(fmt, defaultPence),
  );
  const text = value ?? ownText;
  const [touched, setTouched] = useState(false);
  const pence = parse(text);
  const localError =
    touched && text.trim() !== "" && pence === null ? local
        ? i18n.m.cash.amountError
        : allowZero
          ? i18n.m.validation.amountOptional[currency]
          : amountRequiredError(i18n)
      : null;
  const shown = error ?? localError;

  if (size === "hero") {
    const symbol = local ? symbolOf(local, i18n.locale) : CURRENCIES[currency].symbol;
    const empty = text.trim() === "";
    return (
      <div className="flex flex-col items-center gap-1 text-center">
        <label htmlFor={id} className="sr-only">
          {label}
        </label>
        <div className={`flex items-baseline justify-center text-amount font-bold tracking-tight tabular-nums ${empty ? "text-muted/60" : "text-text"}`}>
          <span aria-hidden="true">{symbol}</span>
          <input
            id={id}
            inputMode={wholeUnits ? "numeric" : "decimal"}
            autoComplete="off"
            placeholder="0"
            disabled={disabled}
            value={text}
            required={required}
            autoFocus={autoFocus}
            aria-invalid={shown ? true : undefined}
            aria-describedby={describedBy(id, hint, shown)}
            onChange={(e) => {
              if (value === undefined) setOwnText(e.target.value);
              onChange?.(e.target.value);
              onValueChange?.(parse(e.target.value));
            }}
            onBlur={() => setTouched(true)}
            style={{ width: `${Math.max(1, text.length)}ch` }}
            className="min-w-[1ch] max-w-[9ch] bg-transparent p-0 text-left outline-none caret-accent-fg placeholder:text-muted/60"
          />
        </div>
        {shown ? (
          <p id={`${id}-error`} role="alert" className="text-caption text-danger-fg">
            {shown}
          </p>
        ) : hint ? (
          <p id={`${id}-hint`} className="text-caption text-muted">
            {hint}
          </p>
        ) : null}
        {name ? <input type="hidden" name={name} value={pence ?? ""} /> : null}
      </div>
    );
  }

  return (
    <FieldShell id={id} label={label} hint={hint} error={shown}>
      <div
        className={`flex ${sizes[size].box} items-center gap-1 rounded-sm border bg-card-raised px-4 focus-within:outline-2 focus-within:outline-solid focus-within:outline-offset-2 focus-within:outline-accent-fg ${borderFor(shown)}`}
      >
        <span aria-hidden="true" className={`${sizes[size].text} font-semibold text-muted`}>
          {local ? symbolOf(local, i18n.locale) : CURRENCIES[currency].symbol}
        </span>
        <input
          id={id}
          inputMode={wholeUnits ? "numeric" : "decimal"}
          autoComplete="off"
          placeholder={wholeUnits ? "0" : "0.00"}
          disabled={disabled}
          value={text}
          required={required}
          autoFocus={autoFocus}
          aria-invalid={shown ? true : undefined}
          aria-describedby={describedBy(id, hint, shown)}
          onChange={(e) => {
            if (value === undefined) setOwnText(e.target.value);
            onChange?.(e.target.value);
            onValueChange?.(parse(e.target.value));
          }}
          onBlur={() => setTouched(true)}
          className={`w-full min-w-0 bg-transparent ${sizes[size].text} font-semibold tabular-nums text-text placeholder:text-muted outline-none`}
        />
      </div>
      {name ? <input type="hidden" name={name} value={pence ?? ""} /> : null}
    </FieldShell>
  );
}
