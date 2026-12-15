"use client";

import { useEffect, type ReactNode } from "react";

type Props = {
  text: ReactNode;
  /** Where the point sits along the bar, 0–100: the end of the filled part. */
  anchorPercent: number;
  open: boolean;
  onClose: () => void;
};

/**
 * DS3 Tooltip, under a bar: Ink surface, white 13 text, radius 12, a small point at `anchorPercent`.
 * Put it in a `relative` box right after the bar. While open, a clear layer covers the screen, so a
 * second tap (on the bar or anywhere) closes it; Escape closes it too. Nothing important lives only here (R78).
 */
export function Tooltip({ text, anchorPercent, open, onClose }: Props) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  const at = Math.min(100, Math.max(0, anchorPercent));
  return (
    <>
      <div data-tooltip-backdrop aria-hidden="true" onClick={onClose} className="fixed inset-0 z-30" />
      <span
        data-tooltip-point
        aria-hidden="true"
        className="absolute top-full z-40 mt-1.5 size-2.5 -translate-x-1/2 rotate-45 bg-inverse"
        style={{ left: `clamp(var(--space-3), ${at}%, calc(100% - var(--space-3)))` }}
      />
      <span
        role="tooltip"
        onClick={onClose}
        className="absolute top-full z-40 mt-2.5 rounded-field bg-inverse px-3 py-2 text-caption whitespace-nowrap text-accent-ink"
        style={{ left: `${at}%`, transform: `translateX(-${at}%)` }}
      >
        {text}
      </span>
    </>
  );
}
