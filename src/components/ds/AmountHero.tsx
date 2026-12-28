"use client";

import { useId, useLayoutEffect, useRef, useState } from "react";
import { useI18n } from "@/i18n/client";
import { CURRENCIES } from "@/lib/locale";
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
  /** The symbol before the amount: the home currency's by default ("£12.50", "NT$350"); a cash currency's when paying cash. */
  symbol?: string;
  /** An amount that can't change any more (a withdrawal whose cash is partly spent). */
  disabled?: boolean;
};

const sizes = {
  form: { input: "text-amount tracking-tight", caption: "mt-1 text-caption" },
  detail: { input: "text-hero tracking-tight", caption: "text-label" },
};

/**
 * The hero amount at the top of a form or a detail screen (DS4 add / edit form): the amount itself is the
 * field, centred and typed with the phone's keypad (`inputMode="decimal"`), its currency symbol before it
 * as on the boards (B10 "£12.50", C3). Its focus
 * is the brand caret, a brand line under the amount and, where given, the typing caption (C3); never a box
 * round the amount.
 */
export function AmountHero({ label, value, onChange, size, caption, error, placeholder, typingCaption, symbol, disabled }: Props) {
  const { currency } = useI18n();
  const sign = symbol ?? CURRENCIES[currency].symbol;
  // The symbol is shown, never handed back: the caller keeps just the number ("12.50"). Everything but
  // digits and separators goes, wherever it is: a digit typed before the symbol ("5£12.50") or a pasted
  // symbol would otherwise stay in the value, show twice and fail to parse.
  // Thousands are grouped as the boards show them ("£2,000", "NT$1,000,000"), as you type; the caller gets
  // the number without them ("2000"). Every currency here groups with "," and has "." for its pence.
  const bare = (text: string) => text.replace(/[^\d.]/g, "");
  const grouped = (text: string) => {
    const [whole, ...rest] = text.split(".");
    return [whole.replace(/\B(?=(\d{3})+(?!\d))/g, ","), ...rest].join(".");
  };
  const shown = bare(value) ? `${sign}${grouped(bare(value))}` : "";
  // Grouping moves the text under the caret: it goes back after the same number of digits.
  const inputRef = useRef<HTMLInputElement>(null);
  const caretAfter = useRef<number | null>(null);
  useLayoutEffect(() => {
    const el = inputRef.current;
    const keep = caretAfter.current;
    caretAfter.current = null;
    if (!el || keep === null || document.activeElement !== el) return;
    let at = sign.length;
    for (let seen = 0; at < shown.length && seen < keep; at++) if (/[\d.]/.test(shown[at])) seen++;
    el.setSelectionRange(at, at);
  }, [shown, sign]);
  const [typing, setTyping] = useState(false);
  const shownCaption = typing && typingCaption ? typingCaption : caption;
  const captionId = useId();
  const errorId = useId();
  const described = [shownCaption ? captionId : null, error ? errorId : null].filter(Boolean).join(" ") || undefined;
  return (
    <div className="flex flex-col items-center text-center">
      <input
        ref={inputRef}
        aria-label={label}
        aria-describedby={described}
        aria-invalid={error ? true : undefined}
        inputMode="decimal"
        autoComplete="off"
        value={shown}
        placeholder={placeholder}
        disabled={disabled}
        onChange={(e) => {
          const caret = e.target.selectionStart;
          caretAfter.current = caret === null ? null : bare(e.target.value.slice(0, caret)).length;
          onChange(bare(e.target.value));
        }}
        onFocus={() => setTyping(true)}
        onBlur={() => setTyping(false)}
        className={`peer w-full min-w-0 bg-transparent text-center font-semibold text-text caret-accent-fg tabular-nums outline-none placeholder:text-muted-2 ${sizes[size].input}`}
      />
      {/* The focus cue on every screen, typing caption or not: invisible at rest, as on the boards, brand
          while the amount has focus. It takes no room, so nothing moves. */}
      <span data-focus-line aria-hidden="true" className="-mb-0.5 h-0.5 w-12 rounded-pill bg-transparent peer-focus:bg-accent" />
      {shownCaption ? (
        <span id={captionId} className={`text-muted ${sizes[size].caption}`}>
          {shownCaption}
        </span>
      ) : null}
      <FieldError id={errorId}>{error}</FieldError>
    </div>
  );
}
