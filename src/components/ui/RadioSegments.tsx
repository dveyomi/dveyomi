"use client";

import { useRef, type KeyboardEvent } from "react";
import { focusRing } from "./focus";
import { switchOption, switchTrack } from "./switchStyles";
import type { Segment } from "./SegmentedTabs";

type RadioSegmentsProps<T extends string> = {
  /** Accessible name for the group, e.g. "Theme". */
  label: string;
  options: Segment<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Show the label above the switch, as a form field's label (e.g. "Need or want"). */
  showLabel?: boolean;
};

const STEP: Partial<Record<string, number>> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

/**
 * Pick one of a few settings, shown as a segmented pill: a radiogroup with one
 * tab stop where the arrow keys (and Home / End) move and select. Works on bg and inside a Card.
 * For switching between views use SegmentedTabs; both share switchStyles.
 */
export function RadioSegments<T extends string>({ label, options, value, onChange, showLabel = false }: RadioSegmentsProps<T>) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  function onKeyDown(e: KeyboardEvent, index: number) {
    const step = STEP[e.key];
    const next =
      e.key === "Home" ? 0 : e.key === "End" ? options.length - 1 : step ? (index + step + options.length) % options.length : -1;
    if (next === -1) return;
    e.preventDefault();
    onChange(options[next].value);
    refs.current[next]?.focus();
  }

  const group = (
    <div
      role="radiogroup"
      aria-label={label}
      className={switchTrack}
    >
      {options.map((o, i) => {
        const checked = o.value === value;
        return (
          <button
            key={o.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={checked ? 0 : -1}
            onClick={() => onChange(o.value)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={`${switchOption(checked)} ${focusRing}`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
  if (!showLabel) return group;
  return (
    <div className="flex flex-col gap-2">
      <span aria-hidden="true" className="text-caption font-semibold text-muted">
        {label}
      </span>
      {group}
    </div>
  );
}
