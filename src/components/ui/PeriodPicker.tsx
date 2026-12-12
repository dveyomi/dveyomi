"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { BottomSheet } from "./BottomSheet";
import { ButtonLink } from "./ButtonLink";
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
export function PeriodPicker({ title, sheetTitle, prev, next, options }: PeriodPickerProps) {
  const [open, setOpen] = useState(false);
  const baseId = useId();
  return (
    <div className="flex items-center justify-between gap-2">
      <ButtonLink href={prev.href} variant="secondary" icon="chevron-left">
        <span className="sr-only">{prev.label}</span>
      </ButtonLink>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className={`flex min-h-11 min-w-0 items-center gap-1 rounded-pill px-3 text-title font-semibold text-text hover:bg-card-raised ${focusRing}`}
      >
        <span className="truncate">{title}</span>
        <Icon name="chevron-down" />
      </button>
      <ButtonLink href={next.href} variant="secondary" icon="chevron-right">
        <span className="sr-only">{next.label}</span>
      </ButtonLink>
      <BottomSheet open={open} onClose={() => setOpen(false)} title={sheetTitle}>
        <div className="flex flex-col gap-4">
          {options.map((group, g) => (
            <div key={group.group} className="flex flex-col gap-1">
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
                      className={`flex min-h-12 items-center justify-between gap-3 rounded-md px-2 hover:bg-card-raised ${focusRing}`}
                    >
                      <span className="flex min-w-0 flex-col">
                        <span className="text-body font-semibold text-text">{item.label}</span>
                        {item.detail ? <span className="text-caption text-muted">{item.detail}</span> : null}
                      </span>
                      {item.current ? (
                        <span className="text-accent-fg">
                          <Icon name="check" />
                        </span>
                      ) : null}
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
