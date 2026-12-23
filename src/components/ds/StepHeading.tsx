"use client";

import { useEffect, useRef } from "react";

/**
 * Setup's step title (A1b, A2, A3, A3b): the question 24/600 (tracking -0.4), the explanation 15 Ink 2, 6 under.
 * `focus` (after a step change) moves focus to the question, so a screen reader announces the new step.
 */
export function StepHeading({ title, body, focus = false }: { title: string; body: string; focus?: boolean }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (focus) ref.current?.focus();
  }, [focus, title]);
  return (
    <div>
      <h2 ref={ref} tabIndex={-1} className="text-figure font-semibold tracking-step text-balance outline-none">
        {title}
      </h2>
      <p className="mt-1.5 text-row leading-step text-muted">{body}</p>
    </div>
  );
}

/** Setup's progress (A2, A3, A3b): one 4 bar per step, 6 apart; brand up to this step, track after. */
export function StepProgress({ step, of, label }: { step: number; of: number; label: string }) {
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={1} aria-valuemax={of} aria-valuenow={step} className="flex gap-1.5">
      {Array.from({ length: of }, (_, i) => (
        <span key={i} data-step className={`h-1 flex-1 rounded-pill ${i < step ? "bg-accent" : "bg-track"}`} />
      ))}
    </div>
  );
}
