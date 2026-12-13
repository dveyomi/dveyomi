import type { ReactNode } from "react";

/** Shared label, hint and inline error layout for form controls. */
export function FieldShell({
  id,
  label,
  hint,
  error,
  hideLabel = false,
  children,
}: {
  id: string;
  label: string;
  /** Read out but not shown, where the placeholder says it on screen. */
  hideLabel?: boolean;
  hint?: string;
  error?: string | null;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className={hideLabel ? "sr-only" : "text-caption font-semibold text-muted"}>
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-caption text-danger-fg">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-caption text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function describedBy(id: string, hint?: string, error?: string | null) {
  return error ? `${id}-error` : hint ? `${id}-hint` : undefined;
}

export const controlBox =
  "w-full rounded-field border bg-card px-3.5 text-body text-text placeholder:text-muted transition-colors focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-accent-fg outline-none disabled:opacity-40";

export const borderFor = (error?: string | null) => (error ? "border-danger-fg" : "border-border-field");
