"use client";

import { useRef, type KeyboardEvent } from "react";
import { focusRing } from "./focus";
import { hitArea } from "./hitArea";
import { Icon, type IconName } from "./Icon";

type Props<T extends string> = {
  /** Names the group for screen readers ("Budget view", "Split by"). */
  label: string;
  /** `dot`: a small brand dot after the label (D1w), with what it means for screen readers. */
  options: { value: T; label: string; dot?: string; icon?: IconName }[];
  value: T;
  onChange: (value: T) => void;
  /** 44 at the top of a screen, 40 inside a card (R75); "inline": 44, centred and only as wide as its words (Paid with, R42). */
  size: "screen" | "card" | "inline";
};

/**
 * DS2 Segmented control: a Fill track with a white selected pill and a small shadow. One tab stop;
 * the arrow keys, Home and End move and select.
 */
export function SegmentedControl<T extends string>({ label, options, value, onChange, size }: Props<T>) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const current = Math.max(0, options.findIndex((o) => o.value === value));

  function pick(index: number) {
    const i = (index + options.length) % options.length;
    onChange(options[i].value);
    refs.current[i]?.focus();
  }

  function onKeyDown(event: KeyboardEvent) {
    const moves: Record<string, number> = { ArrowRight: current + 1, ArrowDown: current + 1, ArrowLeft: current - 1, ArrowUp: current - 1, Home: 0, End: options.length - 1 };
    if (!(event.key in moves)) return;
    event.preventDefault();
    pick(moves[event.key]);
  }

  const inline = size === "inline";
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={`flex rounded-pill bg-card-raised p-0.75 text-label ${inline ? "max-w-full self-center" : "w-full"} ${size === "card" ? "h-segment-card" : "h-segment"}`}
    >
      {options.map((option, i) => {
        const selected = i === current;
        return (
          <button
            key={option.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={option.dot ? `${option.label}, ${option.dot}` : undefined}
            tabIndex={selected ? 0 : -1}
            onClick={() => pick(i)}
            onKeyDown={onKeyDown}
            className={`${hitArea} flex min-w-0 items-center justify-center rounded-pill ${inline ? "gap-1.5 px-4" : "flex-1 px-2"} ${
              selected ? "bg-pill font-semibold text-text shadow-pill" : "text-muted"
            } ${focusRing}`}
          >
            {option.icon ? <Icon name={option.icon} size="sm" /> : null}
            <span data-name={option.label} className={`truncate ${inline ? "keep-bold-width" : ""}`}>
              {option.label}
            </span>
            {option.dot ? <span data-dot aria-hidden="true" className="ml-1.5 size-2 shrink-0 rounded-pill bg-accent" /> : null}
          </button>
        );
      })}
    </div>
  );
}
