"use client";

import { Icon } from "./Icon";

type ToastProps = {
  /** e.g. "Saved · Groceries £4.50". */
  title: string;
  /** A second line, e.g. "You can spend £41.20 a day until 23 Dec". */
  detail?: string | null;
  /** One short action, e.g. Undo. */
  action?: { label: string; onClick: () => void } | null;
};

/** A short confirmation that something happened, read out politely, with an optional action such as Undo. */
export function Toast({ title, detail, action }: ToastProps) {
  return (
    <div role="status" className="flex items-center gap-3 rounded-lg bg-inverse py-2.5 pr-1.5 pl-3.5 text-accent-ink shadow-float motion-safe:animate-pop">
      <span aria-hidden="true" className="flex size-5 shrink-0 items-center justify-center rounded-pill border-2 border-accent-inverse text-accent-inverse">
        <Icon name="check" size="xs" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-label font-semibold">{title}</span>
        {detail ? <span className="truncate text-micro opacity-80">{detail}</span> : null}
      </span>
      {action ? (
        <button type="button" onClick={action.onClick} className="min-h-11 shrink-0 rounded-pill px-3 text-label font-semibold text-accent-inverse underline-offset-2 hover:underline">
          {action.label}
        </button>
      ) : null}
    </div>
  );
}
