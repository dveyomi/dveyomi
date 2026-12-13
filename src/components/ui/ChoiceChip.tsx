import type { KeyboardEvent } from "react";
import { Icon, type IconName } from "./Icon";
import { focusRing } from "./focus";

type ChoiceChipProps = {
  label: string;
  icon?: IconName;
  /** A radio in a radiogroup (one choice), or a plain button (e.g. More, New fund). */
  checked?: boolean;
  role?: "radio";
  onClick: () => void;
  onKeyDown?: (e: KeyboardEvent<HTMLButtonElement>) => void;
  tabIndex?: number;
};

/**
 * A pick-one chip with an icon, as for a category or a fund: 36px to see,
 * 44px to tap; chosen is accent-tinted with an accent edge.
 */
export function ChoiceChip({ label, icon, checked, role, onClick, onKeyDown, tabIndex }: ChoiceChipProps) {
  return (
    <button
      type="button"
      role={role}
      aria-checked={role ? Boolean(checked) : undefined}
      tabIndex={tabIndex}
      onClick={onClick}
      onKeyDown={onKeyDown}
      className={`relative flex h-9 items-center gap-1.5 rounded-pill border px-3 text-label transition-colors after:absolute after:inset-x-0 after:-inset-y-1 after:content-[''] ${focusRing} ${
        checked ? "border-accent-fg bg-accent-tint font-semibold text-accent-tint-ink" : "border-border-field bg-card font-medium text-text hover:bg-card-raised"
      }`}
    >
      {icon ? <Icon name={icon} size="sm" /> : null}
      {label}
    </button>
  );
}
