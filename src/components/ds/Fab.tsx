import { focusRing } from "./focus";
import { Icon } from "./Icon";

/** DS2 the + button: 64 round, brand gradient. It always means "add an expense" and sits bottom right next to the nav (R41). */
export function Fab({
  onClick,
  label,
  expanded,
  icon = "plus",
}: {
  onClick: () => void;
  label: string;
  expanded?: boolean;
  /** "close" while the + menu is open (C1). */
  icon?: "plus" | "close";
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-expanded={expanded}
      onClick={onClick}
      className={`inline-flex size-fab shrink-0 items-center justify-center rounded-pill bg-linear-135 from-bar-from to-bar-to text-accent-ink shadow-float ${focusRing}`}
    >
      <Icon name={icon} size="xl" />
    </button>
  );
}
