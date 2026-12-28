import { useId } from "react";
import { FieldError } from "./FieldError";

type Props = {
  /** Shown over the field (13/600, Ink 2) and its accessible name. */
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  /** What is wrong, in words under it (never colour alone). It takes the hint's place. */
  error?: string;
  /** A caption under it (12, Ink 3), read out as its description (I5's length hint). */
  hint?: string;
  autoFocus?: boolean;
  maxLength?: number;
  /** "short" (I5's Send feedback): 120 tall, radius 12, 16 text. */
  size?: "tall" | "short";
  /** The id of the heading that names it; the label over it is then not shown (I5: the card's heading). */
  labelledBy?: string;
};

/**
 * DS3 Text area (C11): the label over a 188 tall field, white, Field border, radius 16, 17 text;
 * focused = the 1.5 brand border, as a typed input (R73). For what you spent, typed or said into the
 * keyboard's own mic.
 */
export function TextArea({ label, value, onChange, placeholder, error, hint, autoFocus, maxLength, size = "tall", labelledBy }: Props) {
  const id = useId();
  const errorId = useId();
  const hintId = useId();
  return (
    <div className="flex flex-col gap-2">
      {labelledBy ? null : (
        <label htmlFor={id} className="text-label font-semibold text-muted">
          {label}
        </label>
      )}
      <textarea
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoFocus={autoFocus}
        maxLength={maxLength}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : hint ? hintId : undefined}
        aria-labelledby={labelledBy}
        className={`${size === "short" ? "h-textarea-short rounded-field text-body" : "min-h-textarea rounded-md text-heading"} w-full resize-none border bg-card px-4 py-3.5 text-text outline-none placeholder:text-muted-2 focus:border-accent-selected focus:border-selected ${error ? "border-danger-fg" : "border-border-field"}`}
      />
      <FieldError id={errorId}>{error}</FieldError>
      {hint && !error ? (
        <p id={hintId} className="-mt-0.5 text-caption text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
