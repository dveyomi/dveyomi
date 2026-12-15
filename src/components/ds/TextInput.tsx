import type { InputHTMLAttributes, ReactNode } from "react";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "className"> & {
  /** Names the field for screen readers; the placeholder shows the hint. */
  label: string;
  /** A note beside the field, in the fixed 124 ("32% of £373.83"). */
  aside?: ReactNode;
};

/**
 * DS3 Typed input: 44 everywhere, white, Field border, radius 12; focused = a 1.5 brand border (R73).
 * The brand border is the focus ring. Placeholders in Ink 3.
 */
export function TextInput({ label, aside, type = "text", ...input }: Props) {
  const field = (
    <input
      {...input}
      type={type}
      aria-label={label}
      className={`h-input w-full min-w-0 rounded-field border border-border-field bg-card px-3.5 text-body font-medium text-text tabular-nums placeholder:font-normal placeholder:text-muted-2 outline-none focus:border-accent-fg focus:border-selected`}
    />
  );
  if (aside === undefined) return field;
  return (
    <div className="flex items-center gap-2.5">
      <div className="min-w-0 flex-1">{field}</div>
      <span className="w-label shrink-0 text-right text-label text-muted tabular-nums">{aside}</span>
    </div>
  );
}
