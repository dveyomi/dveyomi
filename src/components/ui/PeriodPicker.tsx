"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { BottomSheet } from "./BottomSheet";
import { focusRing } from "./focus";
import { Icon } from "./Icon";

export type PeriodChoice = { label: string; detail?: string; href: string; current: boolean };
export type PeriodChoiceGroup = { group: string; items: PeriodChoice[] };

type PeriodPickerProps = {
  /** The period shown, e.g. "December 2026" or "24 Nov – 23 Dec". */
  title: string;
  /** The sheet's heading, e.g. "Show spending for". */
  sheetTitle: string;
  prev: { href: string; label: string };
  next: { href: string; label: string };
  options: PeriodChoiceGroup[];
};

/**
 * One control for "which time range am I looking at": ‹ title ⌄ › where the
 * arrows step back and forward and the title opens a sheet of choices
 * (budget periods and calendar months), the current one ticked.
 */
const arrow = `flex size-11 shrink-0 items-center justify-center rounded-pill text-text hover:bg-card-raised ${focusRing}`;

export function PeriodPicker({ title, sheetTitle, prev, next, options }: PeriodPickerProps) {
  const [open, setOpen] = useState(false);
  const baseId = useId();
  return (
    <div className="flex items-center justify-between gap-2">
      <Link href={prev.href} aria-label={prev.label} className={arrow}>
        <Icon name="chevron-left" />
      </Link>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className={`flex h-11 min-w-0 items-center gap-1.5 rounded-pill border border-border-field bg-bg pr-3 pl-3.5 text-row font-semibold whitespace-nowrap text-text hover:bg-card-raised ${focusRing}`}
      >
        <span className="truncate">{title}</span>
        <Icon name="chevron-down" size="sm" />
      </button>
      <Link href={next.href} aria-label={next.label} className={arrow}>
        <Icon name="chevron-right" />
      </Link>
      <BottomSheet open={open} onClose={() => setOpen(false)} title={sheetTitle}>
        <div className="flex flex-col gap-4">
          {options.map((group, g) => (
            <div key={group.group} className="flex flex-col">
              <h3 id={`${baseId}-${g}`} className="text-caption font-semibold text-muted">
                {group.group}
              </h3>
              <ul aria-labelledby={`${baseId}-${g}`} className="flex flex-col">
                {group.items.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={item.current ? "true" : undefined}
                      onClick={() => setOpen(false)}
                      className={`flex min-h-14 items-center justify-between gap-3 border-b border-border py-1.5 ${focusRing}`}
                    >
                      <span className="flex min-w-0 flex-col gap-0.5">
                        <span className={`text-row text-text ${item.current ? "font-semibold" : "font-medium"}`}>{item.label}</span>
                        {item.detail ? <span className="text-caption text-muted">{item.detail}</span> : null}
                      </span>
                      <span
                        aria-hidden="true"
                        className={`flex size-6 shrink-0 items-center justify-center rounded-pill border-2 ${item.current ? "border-accent-fg" : "border-border-field"}`}
                      >
                        {item.current ? <span className="size-3 rounded-pill bg-accent-fg" /> : null}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </BottomSheet>
    </div>
  );
}
