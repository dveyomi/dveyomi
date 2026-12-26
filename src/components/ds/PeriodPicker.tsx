"use client";

import Link from "next/link";
import { useState } from "react";
import { BottomSheet } from "./BottomSheet";
import { focusRing } from "./focus";
import { Icon } from "./Icon";
import { IconButton } from "./IconButton";
import { RadioMark } from "./Radio";

/** `go`: called in place of following the link, so the caller can show the tap at once. A new tab still opens the link. */
type Go = { go?: () => void };
type Step = Go & { href: string | null; label: string };
type Item = Go & { name: string; detail?: string; href: string; current: boolean };

type Props = {
  /** "24 Nov – 23 Dec", "December 2026". */
  title: string;
  sheetTitle: string;
  /** href null: there is nothing that way (the next period hasn't started). */
  prev: Step;
  next: Step;
  groups: { label: string; items: Item[] }[];
};

const follow = (go?: () => void) =>
  go
    ? (event: { preventDefault: () => void }) => {
        event.preventDefault();
        go();
      }
    : undefined;

function Arrow({ icon, step }: { icon: "back" | "forward"; step: Step }) {
  return step.href ? (
    <IconButton icon={icon} label={step.label} href={step.href} onNavigate={follow(step.go)} tone="plain" />
  ) : (
    <IconButton icon={icon} label={step.label} onClick={() => {}} disabled tone="plain" />
  );
}

/**
 * The period row at the top of the Expenses card (B1, B7a): ‹ and › step back and forward (no fill), the
 * period in a 44 outlined pill with a chevron. It opens "Show spending for" (B6, B9): grouped radio rows
 * that are links; picking one is the action, so the sheet has no Done.
 */
export function PeriodPicker({ title, sheetTitle, prev, next, groups }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <div className="-mx-3 flex items-center justify-between">
      <Arrow icon="back" step={prev} />
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className={`inline-flex h-icon-button min-w-0 items-center gap-1.5 rounded-pill border border-border-control bg-bg px-4 text-row font-semibold whitespace-nowrap ${focusRing}`}
      >
        {title}
        <Icon name="chevron-down" size="sm" />
      </button>
      <Arrow icon="forward" step={next} />
      <BottomSheet title={sheetTitle} open={open} onClose={() => setOpen(false)} dismiss="none">
        {groups.map((g) => (
          <section key={g.label} aria-label={g.label} className="flex flex-col">
            <h3 className="pt-1 pb-1 text-caption font-semibold text-muted">{g.label}</h3>
            {g.items.map((item) => (
              <Link
                key={item.name}
                href={item.href}
                onNavigate={follow(item.go)}
                aria-current={item.current ? "true" : undefined}
                onClick={() => setOpen(false)}
                className={`flex min-h-row items-center gap-3 border-b border-border py-2 ${focusRing}`}
              >
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-row font-semibold">{item.name}</span>
                  {item.detail ? <span className="truncate text-caption text-muted">{item.detail}</span> : null}
                </span>
                <RadioMark checked={item.current} />
              </Link>
            ))}
          </section>
        ))}
      </BottomSheet>
    </div>
  );
}
