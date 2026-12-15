import { focusRing } from "./focus";
import { Icon, type IconName } from "./Icon";

type Props = { icon?: IconName; label: string; value: string; onOpen: () => void };

/**
 * DS3 Picker row: 52 everywhere, white, Field border, radius 12. Label (with its icon) on the left in a
 * fixed 124, value on the right with a chevron in Ink 3. A Date row opens the date picker (PK1) and a
 * pick-one row the list picker (PK2) (R73). The label never wraps; a long value truncates.
 */
export function PickerRow({ icon, label, value, onOpen }: Props) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${label} ${value}`}
      className={`flex h-picker w-full items-center gap-2 rounded-field border border-border-field bg-card px-3.5 text-row ${focusRing}`}
    >
      <span data-row-label className="flex w-label shrink-0 items-center gap-2 whitespace-nowrap text-muted">
        {icon ? <Icon name={icon} size="sm" /> : null}
        <span className="truncate">{label}</span>
      </span>
      <span className="min-w-0 flex-1 truncate text-right font-medium text-text">{value}</span>
      <span data-chevron className="text-muted-2">
        <Icon name="chevron-right" size="sm" />
      </span>
    </button>
  );
}
