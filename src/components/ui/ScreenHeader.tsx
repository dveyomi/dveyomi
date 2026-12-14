import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "./Icon";
import { focusRing } from "./focus";

type ScreenHeaderProps = {
  title: string;
  /** A short line under a left-aligned title, e.g. "Today · Cash". */
  subtitle?: string;
  /** Read out for the round button. */
  closeLabel: string;
  /** Where the round button goes; or `onClose` for a step back inside the screen. */
  closeHref?: string;
  onClose?: () => void;
  /** Close (✕, title centred) or Back (‹, title beside it). */
  kind?: "close" | "back";
  /** Back with the title centred between the round buttons (a trip, the Trips list). */
  centred?: boolean;
  /** A round button on the right (⋯ options); an empty space keeps the title centred without one. */
  action?: ReactNode;
};

/**
 * A full-screen form's top row: a round Close with the title centred (New
 * category), a round Back with the title beside it (Add by voice), or a round Back with the
 * title centred and an optional round action on the right (a trip and its ⋯ options).
 */
export function ScreenHeader({ title, subtitle, closeLabel, closeHref, onClose, kind = "close", centred = false, action }: ScreenHeaderProps) {
  const round = `flex size-11 shrink-0 items-center justify-center rounded-pill text-text ${kind === "back" && !centred ? "bg-card" : "bg-card-raised"} ${focusRing}`;
  const icon = <Icon name={kind === "back" ? "chevron-left" : "close"} />;
  const button = closeHref ? (
    <Link href={closeHref} aria-label={closeLabel} className={round}>
      {icon}
    </Link>
  ) : (
    <button type="button" onClick={onClose} aria-label={closeLabel} className={round}>
      {icon}
    </button>
  );
  if (kind === "back" && !centred)
    return (
      <div className="flex min-h-11 items-center gap-3">
        {button}
        <div className="flex min-w-0 flex-col">
          <h1 className="truncate text-title font-semibold text-text">{title}</h1>
          {subtitle ? <p className="truncate text-caption text-muted">{subtitle}</p> : null}
        </div>
      </div>
    );
  return (
    <div className="grid h-11 grid-cols-[auto_1fr_auto] items-center gap-3">
      {button}
      <h1 className="truncate text-center text-heading font-semibold text-text">{title}</h1>
      {action ?? <span aria-hidden="true" className="size-11" />}
    </div>
  );
}
