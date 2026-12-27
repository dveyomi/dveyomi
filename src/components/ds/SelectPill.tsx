import { focusRing } from "./focus";
import { Icon, type IconName } from "./Icon";

type Props = {
  icon: IconName;
  /** What is being chosen, for screen readers ("Paid with"): the pill shows only the choice. */
  label: string;
  value: string;
  onOpen: () => void;
};

/** A centred 44 pill showing the choice made, with a down arrow; it opens the list picker (Paid with, two currencies or more: R42). */
export function SelectPill({ icon, label, value, onOpen }: Props) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${label} ${value}`}
      aria-haspopup="dialog"
      className={`press flex h-segment max-w-full items-center gap-2 self-center rounded-pill border border-border-control bg-card px-3.5 text-label font-semibold text-text ${focusRing}`}
    >
      <Icon name={icon} size="sm" />
      <span className="truncate">{value}</span>
      <span className="text-muted">
        <Icon name="chevron-down" size="sm" />
      </span>
    </button>
  );
}
