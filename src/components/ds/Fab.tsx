import { focusRing } from "./focus";
import { Icon } from "./Icon";

/** DS2 the + button: 64 round, brand gradient. It always means "add an expense" and sits bottom right next to the nav (R41). */
export function Fab({
  onClick,
  label,
  expanded,
  icon = "plus",
  rail = false,
  active = false,
}: {
  onClick: () => void;
  label: string;
  expanded?: boolean;
  /** "close" while the + menu is open (C1). */
  icon?: "plus" | "close";
  /** In the bottom nav: from 768 px the nav is a left rail and the + a full-width "Add expense" under the tabs. */
  rail?: boolean;
  /** Its screen is open (adding an expense): marked, like a current tab, and dimmed a touch. */
  active?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-expanded={expanded}
      data-active={active ? "" : undefined}
      aria-current={active ? "page" : undefined}
      onClick={onClick}
      className={`inline-flex size-fab shrink-0 items-center justify-center rounded-pill bg-linear-135 from-bar-from to-bar-to text-accent-ink shadow-float ${
        rail ? "md:h-11 md:w-full md:gap-2 md:bg-accent md:bg-none md:text-row md:font-semibold md:shadow-none" : ""
      } ${active ? "brightness-90" : ""} ${focusRing}`}
    >
      <Icon name={icon} size="xl" />
      {rail ? <span className="sr-only md:not-sr-only">{label}</span> : null}
    </button>
  );
}
