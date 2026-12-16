"use client";

import { categoryFill, categoryInk } from "./categoryInk";
import { Icon } from "./Icon";
import { SERIES, type Series } from "./series";

type Props = {
  label: string;
  value: Series;
  onChange: (colour: Series) => void;
  /** Each slot's name, read out: "Blue". */
  names: Record<(typeof SERIES)[number], string>;
};

/** DS2 Colour swatches (D4): the eight category colours as 32 dots, a check and a ring on the picked one. 44 targets. */
export function ColourSwatches({ label, value, onChange, names }: Props) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-label font-semibold text-muted">{label}</legend>
      <div className="-mx-1.5 flex justify-between">
        {SERIES.map((s) => (
          <label key={s} className="relative flex size-icon-button cursor-pointer items-center justify-center rounded-pill">
            <input type="radio" name="colour" className="peer sr-only" checked={value === s} onChange={() => onChange(s)} aria-label={names[s]} />
            <span
              aria-hidden="true"
              className={`flex size-8 items-center justify-center rounded-pill ring-offset-2 ring-offset-bg peer-checked:ring-2 peer-checked:ring-current peer-focus-visible:ring-2 peer-focus-visible:ring-accent-fg ${categoryInk(s)}`}
            >
              <span data-swatch className={`flex size-8 items-center justify-center rounded-pill text-accent-ink ${categoryFill(s)}`}>
                {value === s ? <Icon name="check" size="sm" /> : null}
              </span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
