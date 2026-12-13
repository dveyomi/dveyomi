"use client";

import { useI18n } from "@/i18n/client";
import { useState } from "react";
import { BottomSheet, Icon, SERIES, seriesFill, seriesInk, seriesTint, type IconName, type Series } from "@/components/ui";
import { focusRing } from "@/components/ui/focus";
import { CATEGORY_ICONS } from "./categoryIcon";

/**
 * The big round icon at the top of Add category and Add fund: it follows the name until one is
 * picked; tapping it opens every icon to choose from. Shared so both forms look and work the same.
 */
export function IconPreviewPicker({
  icon,
  colour,
  onPick,
  hint,
  changeLabel,
  chooseLabel,
  chooseHint,
  testId,
}: {
  icon: IconName | null;
  colour: Series;
  onPick: (icon: IconName) => void;
  hint: string;
  changeLabel: string;
  chooseLabel: string;
  chooseHint?: string;
  testId?: string;
}) {
  const [choosing, setChoosing] = useState(false);
  return (
    <div className="flex flex-col items-center gap-2 pt-1">
      <button type="button" onClick={() => setChoosing(true)} aria-label={changeLabel} className={`relative rounded-pill ${focusRing}`}>
        <span
          key={icon ?? "none"}
          data-testid={testId}
          data-icon={icon ?? ""}
          className={`flex size-18 items-center justify-center rounded-pill motion-safe:animate-pop ${seriesTint(colour)} ${seriesInk(colour)}`}
        >
          {icon ? <Icon name={icon} size="xl" /> : <span className="text-title font-semibold text-muted">?</span>}
        </span>
        <span aria-hidden="true" className="absolute -right-0.5 -bottom-0.5 flex size-6 items-center justify-center rounded-pill bg-card text-text shadow-pill">
          <Icon name="edit" size="xs" />
        </span>
      </button>
      <p className="text-caption text-muted">{hint}</p>
      <BottomSheet open={choosing} onClose={() => setChoosing(false)} title={chooseLabel}>
        {chooseHint ? <p className="mb-3 text-caption text-muted">{chooseHint}</p> : null}
        <div role="radiogroup" aria-label={chooseLabel} className="grid grid-cols-6 gap-2">
          {CATEGORY_ICONS.map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={icon === n}
              aria-label={n}
              onClick={() => {
                onPick(n);
                setChoosing(false);
              }}
              className={`flex size-12 items-center justify-center justify-self-center rounded-pill ${focusRing} ${
                icon === n ? `${seriesTint(colour)} ${seriesInk(colour)} ring-2 ring-current` : "bg-card-raised text-text"
              }`}
            >
              <Icon name={n} />
            </button>
          ))}
        </div>
      </BottomSheet>
    </div>
  );
}

/** The eight palette colours as round swatches (a radio group), shared by categories and funds. */
export function ColourSwatches({ value, onChange, label }: { value: Series; onChange: (s: Series) => void; label: string }) {
  const { m } = useI18n();
  return (
    <fieldset className="flex flex-col">
      <legend className="mb-2 text-caption font-semibold text-muted">{label}</legend>
      <div className="-mx-2 flex justify-between">
        {SERIES.map((s) => (
          <label key={s} className={`relative flex size-11 cursor-pointer items-center justify-center rounded-pill ${focusRing}`}>
            <input type="radio" name="colour" className="peer sr-only" checked={value === s} onChange={() => onChange(s)} aria-label={m.category.colours[s]} />
            <span
              aria-hidden="true"
              className={`flex size-7 items-center justify-center rounded-pill text-card ring-offset-2 ring-offset-bg peer-checked:ring-2 peer-checked:ring-current peer-focus-visible:ring-2 peer-focus-visible:ring-accent-fg ${seriesFill(s)} ${seriesInk(s)}`}
            >
              {value === s ? (
                <span className="text-card">
                  <Icon name="check" size="xs" />
                </span>
              ) : null}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
