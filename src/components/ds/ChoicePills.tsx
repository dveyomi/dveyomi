"use client";

import { useRef, type KeyboardEvent } from "react";
import { focusRing } from "./focus";
import { hitArea } from "./hitArea";

type Props<T extends string> = {
  /** Names the group for screen readers ("Share for Investment"). */
  label: string;
  options: { value: T; label: string }[];
  value: T | null;
  onChange: (value: T) => void;
};

/**
 * F6's share pills: a row of equal 36 pills, 6 apart, Control edge, 14/500; the picked one brand tint with a
 * 1.5 brand edge and brand ink. Each has a 44 tap area. Like SegmentedControl, it is one Tab stop (the picked
 * pill, or the first when none is), and the arrow keys, Home and End move and pick.
 */
export function ChoicePills<T extends string>({ label, options, value, onChange }: Props<T>) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const index = options.findIndex((o) => o.value === value);
  const current = Math.max(0, index);

  function pick(i: number) {
    const at = (i + options.length) % options.length;
    onChange(options[at].value);
    refs.current[at]?.focus();
  }

  function onKeyDown(event: KeyboardEvent) {
    const moves: Record<string, number> = { ArrowRight: current + 1, ArrowDown: current + 1, ArrowLeft: current - 1, ArrowUp: current - 1, Home: 0, End: options.length - 1 };
    if (!(event.key in moves)) return;
    event.preventDefault();
    pick(index < 0 && (event.key === "ArrowRight" || event.key === "ArrowDown") ? 0 : moves[event.key]);
  }

  return (
    <div role="radiogroup" aria-label={label} className="flex gap-1.5">
      {options.map((o, i) => {
        const picked = o.value === value;
        return (
          <button
            key={o.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={picked}
            tabIndex={i === current ? 0 : -1}
            onClick={() => pick(i)}
            onKeyDown={onKeyDown}
            className={`${hitArea} press flex h-9 min-w-0 flex-1 items-center justify-center rounded-pill text-label font-medium tabular-nums ${
              picked ? "border-selected border-accent-selected bg-accent-tint text-accent-tint-ink" : "border border-border-control bg-card text-text"
            } ${focusRing}`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
