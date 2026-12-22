"use client";

import { useI18n } from "@/i18n/client";
import { BottomSheet } from "./BottomSheet";
import { Button } from "./Button";
import { focusRing } from "./focus";
import { Icon } from "./Icon";
import type { IconName } from "./Icon";
import { IconCircle, type CircleTone } from "./IconCircle";
import { RadioMark } from "./Radio";

type Option<T> = { value: T; name: string; detail?: string; icon?: IconName; tint?: CircleTone };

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
};

/**
 * PK2 List picker sheet (template): every "pick one" row opens it (Paid from, Paid with, Trip, How
 * often, Category …). Radio rows (icon circle, name over detail, radio on the right), then Done.
 */
export function ListPickerSheet<T extends string>({ title, subtitle, open, onClose, options, value, onChange, look = "radio", pickCloses = false }: Props<T>) {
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
              className={`flex min-h-row items-center gap-3 border-b border-border py-3 text-left last:border-b-0 ${focusRing}`}
            >
              {o.icon ? <IconCircle icon={o.icon} tone={o.tint ?? "brand"} /> : null}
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
      {check || pickCloses ? null : (
        <Button size="bottom" variant="primary" onClick={onClose}>
          {m.common.done}
        </Button>
      )}
    </BottomSheet>
  );
}
