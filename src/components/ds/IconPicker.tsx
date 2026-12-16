"use client";

import { useState } from "react";
import { BottomSheet } from "./BottomSheet";
import { categoryInk, categoryTint } from "./categoryInk";
import { focusRing } from "./focus";
import { Icon, type IconName } from "./Icon";
import type { Series } from "./series";

type Props = {
  /** The icon shown, or null for "?" until a name suggests one (D4). */
  icon: IconName | null;
  colour: Series;
  /** The icons offered, in order. */
  icons: readonly IconName[];
  onPick: (icon: IconName) => void;
  /** Under the preview: "Picked from the name. Tap to change." */
  hint: string;
  /** The preview's accessible name: "Change icon". */
  changeLabel: string;
  /** The sheet's title: "Choose an icon". */
  title: string;
  /** Under the sheet's title: "We picked one from the name. Tap another to change it." */
  sheetHint: string;
};

/**
 * DS4 Icon picker (D4–D6): a 72 preview in the chosen colour with a small pencil, the hint under it.
 * Tapping it opens "Choose an icon": a grid of 48 round icons on Fill, the picked one in its colour
 * with a ring, and Done.
 */
export function IconPicker({ icon, colour, icons, onPick, hint, changeLabel, title, sheetHint }: Props) {
  const [open, setOpen] = useState(false);
  const look = `${categoryTint(colour)} ${categoryInk(colour)}`;
  return (
    <div className="flex flex-col items-center gap-2">
      <button type="button" aria-label={changeLabel} aria-haspopup="dialog" onClick={() => setOpen(true)} className={`relative rounded-pill ${focusRing}`}>
        <span data-icon={icon ?? ""} className={`flex size-18 items-center justify-center rounded-pill ${look}`}>
          {icon ? <Icon name={icon} size="xl" /> : <span className="text-title font-semibold">?</span>}
        </span>
        <span aria-hidden="true" className="absolute -right-0.5 -bottom-0.5 flex size-6 items-center justify-center rounded-pill bg-card text-text shadow-pill">
          <Icon name="edit" size="xs" />
        </span>
      </button>
      <p className="text-caption text-muted">{hint}</p>
      <BottomSheet open={open} onClose={() => setOpen(false)} title={title} dismiss="done">
        <p className="-mt-2 text-label text-muted">{sheetHint}</p>
        <div role="radiogroup" aria-label={title} className="grid grid-cols-6 gap-2 pb-6">
          {icons.map((name) => (
            <button
              key={name}
              type="button"
              role="radio"
              aria-checked={icon === name}
              aria-label={name}
              onClick={() => onPick(name)}
              className={`flex size-12 items-center justify-center justify-self-center rounded-pill ${focusRing} ${
                icon === name ? `${look} border-selected border-current` : "bg-card-raised text-text"
              }`}
            >
              <Icon name={name} />
            </button>
          ))}
        </div>
      </BottomSheet>
    </div>
  );
}
