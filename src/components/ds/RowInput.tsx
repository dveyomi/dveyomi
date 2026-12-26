import { useId, type InputHTMLAttributes, type ReactNode } from "react";
import { FieldError } from "./FieldError";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "className" | "size"> & {
  label: string;
  /** After the value, inside the box: the trip's flag button (H1-3). */
  end?: ReactNode;
  error?: string;
};

/**
 * DS3 Row input (H1-3, H4-10): a 52 white box with the Field border and radius 12, its label on the left in
 * Ink 2, the value typed on the right at the row size, 16 px (600 once filled; under 16 px iPhone zooms in on tap), and an
 * optional end slot. Focused = a 1.5 brand
 * border. An error turns the border red and says why under it.
 */
export function RowInput({ label, end, error, ...input }: Props) {
  const errorId = useId();
  const border = error ? "border-danger-fg" : "border-border-field";
  return (
    <div className="flex flex-col gap-1">
      <label
        data-edge
        className={`flex min-h-picker items-center gap-2.5 rounded-field border bg-card ${end ? "pr-2 pl-3.5" : "px-3.5"} text-row ${border} focus-within:border-selected focus-within:border-accent-selected`}
      >
        <span className="shrink-0 text-muted">{label}</span>
        <input
          {...input}
          type="text"
          aria-label={label}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className={`min-w-0 flex-1 bg-transparent text-right text-row outline-none placeholder:font-normal placeholder:text-muted ${input.value ? "font-semibold text-text" : "text-text"}`}
        />
        {end}
      </label>
      {error ? <FieldError id={errorId}>{error}</FieldError> : null}
    </div>
  );
}
