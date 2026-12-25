import { useId, type InputHTMLAttributes, type ReactNode } from "react";
import { FieldError } from "./FieldError";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "className" | "size"> & {
  /** Names the field for screen readers; the placeholder shows the hint. */
  label: string;
  /** A note beside the field, in the fixed 124 ("32% of £373.83"). */
  aside?: ReactNode;
  /**
   * "full" fills its column; "amount" is the 112 field at the end of a row (D8, D13); "tall" is setup's
   * field (A2, A3b): its label shows above (14/500), and it is 52 with 16 padding; "row" is 52 like the
   * picker rows it sits with (the expense form's Name: C2, B10, E8).
   */
  size?: "full" | "amount" | "tall" | "row";
  /** Tall only: a symbol before the value, in Ink 2 ("£"). */
  prefix?: string;
  /** Where the text sits: amounts in a row read from the right. */
  align?: "start" | "end";
  /** A label drawn inside the field, before the value ("⌚ Budget each period   £400", D4). */
  leading?: ReactNode;
  /** What is wrong with the value: a red border plus these words under the field (never colour alone). */
  error?: string;
};

const look = "rounded-field border bg-card";
const ring = "focus:border-accent-selected focus:border-selected";
const text = "text-body font-medium text-text tabular-nums placeholder:font-normal placeholder:text-muted-2 outline-none";

/**
 * DS3 Typed input: 44 (52 among picker rows), white, Field border, radius 12; focused = a 1.5 brand border (R73).
 * The brand border is the focus ring. Placeholders in Ink 3. An error turns the border red and says
 * why under the field; in a row (`flex flex-wrap`) the words take a line of their own.
 */
export function TextInput({ label, aside, size = "full", align = "start", leading, error, prefix, type = "text", ...input }: Props) {
  const errorId = useId();
  const border = error ? "border-danger-fg" : "border-border-field";
  const width = size === "amount" ? "w-28 shrink-0 px-3" : "w-full min-w-0 px-3.5";
  const alignment = align === "end" ? "text-right" : "";
  const described = [input["aria-describedby"], error ? errorId : null].filter(Boolean).join(" ") || undefined;
  const props = { ...input, type, "aria-label": label, "aria-invalid": error ? true : input["aria-invalid"], "aria-describedby": described };

  if (size === "tall") {
    return (
      <div className="flex flex-col gap-1.5">
        <label className="flex flex-col gap-1.5">
          <span aria-hidden="true" className="text-label font-medium">
            {label}
          </span>
          <span data-field data-edge className={`flex h-picker items-center gap-1.5 px-4 ${look} ${border} focus-within:border-accent-selected focus-within:border-selected`}>
            {prefix ? <span className="text-body text-muted">{prefix}</span> : null}
            <input {...props} className="h-full min-w-0 flex-1 bg-transparent text-body text-text tabular-nums outline-none placeholder:text-muted-2" />
          </span>
        </label>
        {error ? <FieldError id={errorId}>{error}</FieldError> : null}
      </div>
    );
  }

  const field = leading ? (
    <label data-edge className={`flex h-input w-full min-w-0 items-center gap-2 px-3.5 ${look} ${border} focus-within:border-accent-selected focus-within:border-selected`}>
      <span className="flex min-w-0 items-center gap-2 text-row text-muted">{leading}</span>
      <input {...props} className={`ml-auto w-24 min-w-0 bg-transparent ${text} ${alignment}`} />
    </label>
  ) : (
    <input {...props} className={`${size === "row" ? "h-picker" : "h-input"} ${width} ${look} ${border} ${ring} ${text} ${alignment}`} />
  );

  const withAside =
    aside === undefined ? (
      field
    ) : (
      <div className="flex items-center gap-2.5">
        <div className="min-w-0 flex-1">{field}</div>
        <span className="w-label shrink-0 text-right text-label text-muted tabular-nums">{aside}</span>
      </div>
    );
  if (!error) return withAside;
  return (
    <div className="contents">
      {withAside}
      <div className="basis-full">
        <FieldError id={errorId}>{error}</FieldError>
      </div>
    </div>
  );
}
