"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useI18n } from "@/i18n/client";
import { Icon } from "@/components/ui";
import { focusRing } from "@/components/ui/focus";

type SafeToSpendInfoProps = {
  leftToSpendPence: number;
  needsLeftPence: number;
  daysLeft: number;
  /** The worked-out figure is below zero (or zero), so nothing is free. */
  belowZero?: boolean;
};

/**
 * The ⓘ beside Safe to spend per day: a small icon with a 44px tap area that opens a short dark note
 * inside the card (one sentence, then the period's own figures). Place it inside a `relative` card.
 */
export function SafeToSpendInfo({ leftToSpendPence, needsLeftPence, daysLeft, belowZero = false }: SafeToSpendInfoProps) {
  const { m, fmt } = useI18n();
  const b = m.budget;
  const [open, setOpen] = useState(false);
  const noteId = useId();
  const button = useRef<HTMLButtonElement>(null);
  const gotIt = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (open) gotIt.current?.focus();
  }, [open]);

  function close() {
    setOpen(false);
    button.current?.focus();
  }

  return (
    <>
      <button
        ref={button}
        type="button"
        aria-label={b.safeInfo}
        aria-expanded={open}
        aria-controls={open ? noteId : undefined}
        onClick={() => setOpen(!open)}
        className={`-my-3.25 -mr-3.5 -ml-2.5 flex size-11 shrink-0 items-center justify-center rounded-pill text-muted ${focusRing}`}
      >
        <Icon name="info" size="sm" />
      </button>
      {open ? (
        <div
          id={noteId}
          role="note"
          onKeyDown={(e) => e.key === "Escape" && close()}
          className="absolute inset-x-3 bottom-19 z-10 rounded-md bg-text px-3.5 pt-3 pb-1 text-caption text-card shadow-float"
        >
          <strong className="mb-0.5 block text-label">{b.safePerDay}</strong>
          {b.safeNote}
          <span className="mt-2 block tabular-nums opacity-80">
            {belowZero ? b.safeNothing : b.safeFree(fmt.money(leftToSpendPence - needsLeftPence), daysLeft)}
          </span>
          <button
            ref={gotIt}
            type="button"
            onClick={close}
            className={`-mr-2 ml-auto flex h-11 items-center px-2 text-label font-semibold text-accent-inverse ${focusRing}`}
          >
            {b.gotIt}
          </button>
        </div>
      ) : null}
    </>
  );
}
