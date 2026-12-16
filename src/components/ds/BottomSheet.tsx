"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useI18n } from "@/i18n/client";
import { focusRing } from "./focus";
import { useClientReady } from "./usePortal";

type Props = {
  title: string;
  open: boolean;
  onClose: () => void;
  /**
   * The header button: "done" when choices apply at once, "cancel" when the sheet has its own save,
   * "none" when the body already has its buttons (the pickers' Done) or it is a confirmation.
   */
  dismiss: "done" | "cancel" | "none";
  /** Beside the title on the right, in place of a header button: the date picker's picked date (PK1). */
  aside?: ReactNode;
  /** "alertdialog" for a confirmation that asks before something can't be taken back (E7 Delete). */
  role?: "dialog" | "alertdialog";
  /** One line under the title, announced with the sheet (aria-describedby): what a confirmation means. */
  description?: string;
  children: ReactNode;
};

/**
 * DS4 Bottom sheet. Renders into document.body so no parent's styles reach it. Dims the screen
 * (scrim), white, radius 24 on top, a grab handle, the title (20/600), then the content (R76). The
 * scrim and Escape close it; focus moves into it and back to where it was.
 */
export function BottomSheet({ title, open, onClose, dismiss, aside, role = "dialog", description, children }: Props) {
  const { m } = useI18n();
  const ready = useClientReady();
  const titleId = useId();
  const descriptionId = useId();
  const panel = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeRef.current();
    };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      before?.focus?.();
    };
  }, [open]);

  if (!open || !ready) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex flex-col justify-end">
      <div data-scrim aria-hidden="true" onClick={onClose} className="absolute inset-0 bg-scrim" />
      <div
        ref={panel}
        role={role}
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
        className="relative mx-auto mt-12 flex max-h-full w-full max-w-phone flex-col gap-3.5 overflow-y-auto rounded-t-sheet bg-card px-5 pt-3 pb-safe shadow-sheet outline-none"
      >
        <span data-handle aria-hidden="true" className="h-1 w-10 shrink-0 self-center rounded-pill bg-border-line" />
        <div className="flex items-center justify-between gap-3">
          <h2 id={titleId} className="min-w-0 text-title font-semibold">
            {title}
          </h2>
          {dismiss !== "none" ? (
            // A text action (15/600, brand) with a 44 × 64 tap area, as D6 draws it (R76).
            <button
              type="button"
              onClick={onClose}
              className={`-mr-3 inline-flex h-icon-button min-w-sheet-action shrink-0 items-center justify-center rounded-field px-3 text-row font-semibold whitespace-nowrap text-accent-fg ${focusRing}`}
            >
              {dismiss === "done" ? m.common.done : m.common.cancel}
            </button>
          ) : (
            aside
          )}
        </div>
        {description ? (
          <p id={descriptionId} className="-mt-1.5 text-label text-muted">
            {description}
          </p>
        ) : null}
        {children}
      </div>
    </div>,
    document.body,
  );
}
