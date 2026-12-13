import type { InputHTMLAttributes } from "react";
import { Icon } from "./Icon";

type SearchFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "className"> & {
  /** Read out, since the pill shows only the placeholder. */
  label: string;
};

/** A search pill: a magnifier, then the text. Its label is for screen readers; the placeholder says it on screen. */
export function SearchField({ label, ...input }: SearchFieldProps) {
  return (
    <label className="flex h-12 items-center gap-2.5 rounded-pill border border-border-field bg-card px-4 focus-within:outline-2 focus-within:outline-solid focus-within:outline-offset-2 focus-within:outline-accent-fg">
      <span aria-hidden="true" className="text-muted">
        <Icon name="search" size="sm" />
      </span>
      <span className="sr-only">{label}</span>
      <input
        type="search"
        {...input}
        className="min-w-0 flex-1 bg-transparent text-row text-text outline-none placeholder:text-muted"
      />
    </label>
  );
}
