"use client";

import { useI18n } from "@/i18n/client";
import { focusRing } from "./focus";
import { hitArea } from "./hitArea";
import { Icon } from "./Icon";

const positions = {
  // Just above the floating nav.
  "above-nav": "fixed inset-x-4 bottom-nav-clearance z-40 mx-auto max-w-phone",
  // 24 from the bottom on a screen without the nav.
  bottom: "fixed inset-x-4 bottom-6 z-40 mx-auto max-w-phone",
  // In the flow, for the design gallery.
  inline: "",
};

type Props = {
  message: string;
  /** Shown after the message: "6 expenses saved · £94.84". */
  detail?: string;
  /** A second line under the message (13, soft inverse ink): "£10.99 a month · next on 20 Dec" (E6y). */
  subline?: string;
  onUndo?: () => void;
  position?: keyof typeof positions;
  /** Something was saved: a brand circle with a tick before the words (C9, B1s, H3-11s). */
  done?: boolean;
};

/** DS3 Toast: Ink surface, radius 16, white text, Undo in brand (R77). */
export function Toast({ message, detail, subline, onUndo, position = "above-nav", done = false }: Props) {
  const { m } = useI18n();
  return (
    <div
      role="status"
      className={`flex items-center gap-2.5 rounded-md bg-inverse px-3.5 py-3 text-row text-accent-ink ${positions[position]}`}
    >
      {done ? (
        <span data-done aria-hidden="true" className="flex size-6 shrink-0 items-center justify-center rounded-pill bg-accent text-accent-ink">
          <Icon name="check" size="sm" />
        </span>
      ) : null}
      {subline ? (
        <p className="min-w-0 flex-1">
          <span className="block">{message}</span>
          <span className="block text-caption text-inverse-soft">{subline}</span>
        </p>
      ) : (
        <p className="min-w-0 flex-1">
          {message}
          {detail ? ` · ${detail}` : null}
        </p>
      )}
      {onUndo ? (
        <button type="button" onClick={onUndo} className={`${hitArea} shrink-0 font-semibold text-accent-inverse ${focusRing}`}>
          {m.ds.undo}
        </button>
      ) : null}
    </div>
  );
}
