import Link from "next/link";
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
};

/**
 * A full-screen form's top row: a round Close with the title centred (New
 * category), or a round Back with the title beside it (Add by voice).
 */
export function ScreenHeader({ title, subtitle, closeLabel, closeHref, onClose, kind = "close" }: ScreenHeaderProps) {
  const round = `flex size-11 shrink-0 items-center justify-center rounded-pill text-text ${kind === "back" ? "bg-card" : "bg-card-raised"} ${focusRing}`;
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
  if (kind === "back")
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
      <span aria-hidden="true" className="size-11" />
    </div>
  );
}
