"use client";

import { useI18n } from "@/i18n/client";
import { BottomSheet } from "./BottomSheet";
import { Button } from "./Button";
import { focusRing } from "./focus";
import { Icon } from "./Icon";
import type { IconName } from "./Icon";
import { IconCircle, type CircleTone } from "./IconCircle";
import { categoryTint } from "./categoryInk";
import { RadioMark } from "./Radio";
import type { ReactNode } from "react";

/**
 * A row's circle: an icon, a mark (A1a's EN and 中, A2a's £ … NT$: 14/600 brand ink on the brand tint) or
 * a flag (I9: 18 on its tint).
 */
type Option<T> = { value: T; name: string; detail?: string; icon?: IconName; mark?: string; flag?: string; tint?: CircleTone };

type Props<T extends string> = {
  title: string;
  subtitle?: string;
  open: boolean;
  onClose: () => void;
  options: Option<T>[];
  value: T;
  /** Called on every pick; Done closes. */
  onChange: (value: T) => void;
  /** "check" (C8 Repeat): plain rows with a brand tick on the picked one and Done in the header. */
  look?: "radio" | "check";
  /** B7g: no Done; a tap picks and closes, and only the picked row's name is 600. */
  pickCloses?: boolean;
  /** Under the rows, above Done: I9's search by city. */
  footer?: ReactNode;
};

/** The tint behind a mark or flag: the brand's, a category colour's, or the page grey. */
function tintOf(tone: CircleTone | undefined): string {
  if (tone === undefined || tone === "brand") return "bg-accent-tint text-accent-tint-ink";
  if (typeof tone === "number") return categoryTint(tone);
  return "bg-card-raised";
}

/**
 * PK2 List picker sheet (template): every "pick one" row opens it (Paid from, Paid with, Trip, How
 * often, Category …). Radio rows (icon circle, name over detail, radio on the right), then Done.
 */
export function ListPickerSheet<T extends string>({ title, subtitle, open, onClose, options, value, onChange, look = "radio", pickCloses = false, footer }: Props<T>) {
  const { m } = useI18n();
  const check = look === "check";
  return (
    <BottomSheet title={title} open={open} onClose={onClose} dismiss={check ? "done" : "none"}>
      {subtitle ? <p className="-mt-2 text-caption text-muted">{subtitle}</p> : null}
      <div role="radiogroup" aria-label={title} className="flex flex-col">
        {options.map((o) => {
          const picked = o.value === value;
          return (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={picked}
              onClick={() => {
                onChange(o.value);
                if (pickCloses) onClose();
              }}
              className={`press-row flex min-h-row items-center gap-3 border-b border-border py-3 text-left last:border-b-0 ${focusRing}`}
            >
              {o.icon ? <IconCircle icon={o.icon} tone={o.tint ?? "brand"} /> : null}
              {o.mark !== undefined || o.flag !== undefined ? (
                <span aria-hidden="true" className={`flex size-icon-circle shrink-0 items-center justify-center rounded-pill ${tintOf(o.tint)}`}>
                  {o.mark !== undefined ? <span className="text-label font-semibold whitespace-nowrap">{o.mark}</span> : <span className="text-title leading-none">{o.flag}</span>}
                </span>
              ) : null}
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className={`truncate text-row ${pickCloses && !picked ? "font-medium" : "font-semibold"}`}>{o.name}</span>
                {o.detail ? <span className="truncate text-caption text-muted">{o.detail}</span> : null}
              </span>
              {check ? (
                picked ? (
                  <span data-check className="text-accent-fg">
                    <Icon name="check" />
                  </span>
                ) : null
              ) : (
                <RadioMark checked={picked} />
              )}
            </button>
          );
        })}
      </div>
      {footer}
      {check || pickCloses ? null : (
        <Button size="bottom" variant="primary" onClick={onClose}>
          {m.common.done}
        </Button>
      )}
    </BottomSheet>
  );
}
