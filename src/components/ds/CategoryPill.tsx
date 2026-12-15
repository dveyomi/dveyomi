import type { Series } from "@/components/ui/series";
import { categoryInk } from "./categoryInk";
import { focusRing } from "./focus";
import { hitArea } from "./hitArea";
import { Icon, type IconName } from "./Icon";

type Props = { name: string; icon: IconName; colour: Series; selected: boolean; onClick: () => void };

/**
 * DS2 Category pill: 40 tall, white with the light Control border, the category's icon on the left.
 * Selected = brand tint, brand border, brand-dark text. The name is in full (R97).
 */
export function CategoryPill({ name, icon, colour, selected, onClick }: Props) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`${hitArea} inline-flex h-pill max-w-full shrink-0 items-center gap-1.5 rounded-pill border px-3.5 text-label whitespace-nowrap ${
        selected ? "border-accent-fg bg-accent-tint font-semibold text-accent-tint-ink" : "border-border-control bg-card text-text"
      } ${focusRing}`}
    >
      <span className={categoryInk(colour)}>
        <Icon name={icon} size="sm" />
      </span>
      <span className="truncate">{name}</span>
    </button>
  );
}
