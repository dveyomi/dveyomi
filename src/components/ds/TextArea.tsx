import { useId } from "react";
import { FieldError } from "./FieldError";

type Props = {
  /** Shown over the field (13/600, Ink 2) and its accessible name. */
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  /** What is wrong, in words under it (never colour alone). */
  error?: string;
  autoFocus?: boolean;
  maxLength?: number;
};

/**
 * DS3 Text area (C11): the label over a 188 tall field, white, Field border, radius 16, 17 text;
 * focused = the 1.5 brand border, as a typed input (R73). For what you spent, typed or said into the
 * keyboard's own mic.
 */
export function TextArea({ label, value, onChange, placeholder, error, autoFocus, maxLength }: Props) {
  const id = useId();
  const errorId = useId();
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-label font-semibold text-muted">
        {label}
      </label>
      <textarea
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoFocus={autoFocus}
        maxLength={maxLength}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className={`min-h-textarea w-full resize-none rounded-md border bg-card px-4 py-3.5 text-heading text-text outline-none placeholder:text-muted-2 focus:border-accent-fg focus:border-selected ${error ? "border-danger-fg" : "border-border-field"}`}
      />
      <FieldError id={errorId}>{error}</FieldError>
    </div>
  );
}
