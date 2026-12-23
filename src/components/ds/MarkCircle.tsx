import type { ReactNode } from "react";

/** A 40 brand-tint circle holding a number or letters in brand ink, 15/600 (A1b's steps 1, 2, 3). */
export function MarkCircle({ children }: { children: ReactNode }) {
  return (
    <span aria-hidden="true" className="inline-flex size-icon-circle shrink-0 items-center justify-center rounded-pill bg-accent-tint text-row font-semibold text-accent-tint-ink tabular-nums">
      {children}
    </span>
  );
}
