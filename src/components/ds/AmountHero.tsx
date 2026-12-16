import { useId } from "react";
import { focusRing } from "./focus";

type Props = {
  /** Names the field for screen readers ("Amount"). */
  label: string;
  value: string;
  onChange: (text: string) => void;
  /** "form": the 56 amount being typed on an add form (E8, C2). "detail": the 44 amount on a payment's screen (E7). */
  size: "form" | "detail";
  /** Under the amount: "Tap to change" (13) on a form, "Every month" (14) on a detail screen. */
  caption?: string;
  /** What is wrong with the amount, in words under it (never colour alone). */
  error?: string;
  /** Shown in Ink 3 while empty: "£0.00" (E8). */
  placeholder?: string;
};

const sizes = {
  form: { input: "text-amount tracking-tight", caption: "mt-1 text-caption" },
  detail: { input: "text-hero tracking-tight", caption: "text-label" },
};

/**
 * The hero amount at the top of a form or a detail screen (DS4 add / edit form): the amount itself is the
 * field, centred and typed with the phone's keypad (`inputMode="decimal"`), with a line under it.
 */
export function AmountHero({ label, value, onChange, size, caption, error, placeholder }: Props) {
  const captionId = useId();
  const errorId = useId();
  const described = [caption ? captionId : null, error ? errorId : null].filter(Boolean).join(" ") || undefined;
  return (
    <div className="flex flex-col items-center text-center">
      <input
        aria-label={label}
        aria-describedby={described}
        aria-invalid={error ? true : undefined}
        inputMode="decimal"
        autoComplete="off"
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className={`w-full min-w-0 rounded-field bg-transparent text-center font-semibold text-text tabular-nums placeholder:text-muted-2 ${focusRing} ${sizes[size].input}`}
      />
      {caption ? (
        <span id={captionId} className={`text-muted ${sizes[size].caption}`}>
          {caption}
        </span>
      ) : null}
      {error ? (
        <p id={errorId} className="pt-1 text-caption text-danger-fg">
          {error}
        </p>
      ) : null}
    </div>
  );
}
