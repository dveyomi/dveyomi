"use client";

import { useId, useState } from "react";
import { FieldError } from "./FieldError";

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
  /** The caption while the amount is being typed (C3): "Typing on your phone's number pad". */
  typingCaption?: string;
};

const sizes = {
  form: { input: "text-amount tracking-tight", caption: "mt-1 text-caption" },
  detail: { input: "text-hero tracking-tight", caption: "text-label" },
};

/**
 * The hero amount at the top of a form or a detail screen (DS4 add / edit form): the amount itself is the
 * field, centred and typed with the phone's keypad (`inputMode="decimal"`), with a line under it. Its focus
 * is the brand caret and the typing caption (C3), never a box round the amount.
 */
export function AmountHero({ label, value, onChange, size, caption, error, placeholder, typingCaption }: Props) {
  const [typing, setTyping] = useState(false);
  const shownCaption = typing && typingCaption ? typingCaption : caption;
  const captionId = useId();
  const errorId = useId();
  const described = [shownCaption ? captionId : null, error ? errorId : null].filter(Boolean).join(" ") || undefined;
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
        onFocus={() => setTyping(true)}
        onBlur={() => setTyping(false)}
        className={`w-full min-w-0 bg-transparent text-center font-semibold text-text caret-accent-fg tabular-nums outline-none placeholder:text-muted-2 ${sizes[size].input}`}
      />
      {shownCaption ? (
        <span id={captionId} className={`text-muted ${sizes[size].caption}`}>
          {shownCaption}
        </span>
      ) : null}
      <FieldError id={errorId}>{error}</FieldError>
    </div>
  );
}
