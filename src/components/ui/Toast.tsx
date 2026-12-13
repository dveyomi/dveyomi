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
    <div role="status" className="flex items-center gap-3 rounded-md bg-text p-3 text-bg shadow-float motion-safe:animate-pop">
      <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-pill bg-positive text-text">
        <Icon name="check" size="sm" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-body font-semibold">{title}</span>
        {detail ? <span className="truncate text-caption">{detail}</span> : null}
      </span>
      {action ? (
        <button type="button" onClick={action.onClick} className="min-h-11 shrink-0 rounded-pill px-3 text-body font-semibold underline-offset-2 hover:underline">
          {action.label}
        </button>
      ) : null}
    </div>
  );
}
