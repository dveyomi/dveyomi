import type { ReactNode } from "react";
import { focusRing } from "./focus";
import { Icon, type IconName } from "./Icon";

type Props = {
  icon?: IconName;
  label: string;
  value: string;
  /** Not needed for "fixed". */
  onOpen?: () => void;
  /** "fixed": shown, not a choice (H3-14n's Paid from on a trip with no budget): no button, Card raised fill, no chevron.
   * "grouped": a row in a card of rows (E7): no border of its own, label in ink, value in Ink 2, a divider between.
   * "joined": a field row inside a PickerGroup, whose box has the border. */
  look?: "field" | "joined" | "grouped" | "select" | "fixed";
  /** For tests: data-testid on the row. */
  testId?: string;
  /** Grouped only: label in Ink 2 and the value in ink 600, as F4's Target £2,000 and G5's rows. */
  strong?: boolean;
  /** Field only: the label takes the room it needs (at least 124) rather than truncating (A2's Home currency). */
  wideLabel?: boolean;
};

/**
 * DS3 Picker row: 52 everywhere, white, Field border, radius 12. Label (with its icon) on the left in a
 * fixed 124, value on the right with a chevron in Ink 3. A Date row opens the date picker (PK1) and a
 * pick-one row the list picker (PK2) (R73). The label never wraps; a long value truncates.
 */
export function PickerRow({ icon, label, value, onOpen, look = "field", strong = false, wideLabel = false, testId }: Props) {
  if (look === "fixed") {
    return (
      <div data-fixed data-testid={testId} className="flex h-picker w-full items-center justify-between gap-3 rounded-field bg-card-raised px-4 text-body">
        <span className="min-w-0 truncate text-muted">{label}</span>
        <span className="min-w-0 truncate font-medium text-text">{value}</span>
      </div>
    );
  }
  if (look === "select") {
    // Setup's Payday (A2): the label above (14/500), the value alone in ink 16, a chevron.
    return (
      <div className="flex flex-col gap-1.5">
        <span aria-hidden="true" className="text-label font-medium">
          {label}
        </span>
        <button
          type="button"
          onClick={onOpen}
          aria-label={`${label} ${value}`}
          className={`press-fill flex h-picker w-full items-center justify-between gap-1.5 rounded-field border border-border-field bg-card px-4 text-body ${focusRing}`}
        >
          <span className="min-w-0 truncate text-left text-text">{value}</span>
          <span data-chevron className="text-muted">
            <Icon name="chevron-right" size="sm" />
          </span>
        </button>
      </div>
    );
  }
  if (look === "grouped") {
    return (
      <button
        type="button"
        onClick={onOpen}
        aria-label={`${label} ${value}`}
        className={`press-row flex min-h-picker w-full items-center gap-3 border-b border-border text-row last:border-b-0 ${focusRing}`}
      >
        {icon ? (
          <span className="text-muted">
            <Icon name={icon} size="md" />
          </span>
        ) : null}
        <span data-row-label className={`min-w-0 flex-1 truncate text-left whitespace-nowrap ${strong ? "text-muted" : "text-text"}`}>
          {label}
        </span>
        <span className={`min-w-0 max-w-1/2 truncate text-right ${strong ? "font-semibold text-text" : "text-muted"}`}>{value}</span>
        <span data-chevron className="text-muted-2">
          <Icon name="chevron-right" size="sm" />
        </span>
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${label} ${value}`}
      className={`flex h-picker w-full items-center gap-2 text-row ${look === "joined" ? "press-row border-b border-border last:border-b-0" : "press-fill rounded-field border border-border-field bg-card px-3.5"} ${focusRing}`}
    >
      <span data-row-label className={`flex shrink-0 items-center gap-2 whitespace-nowrap text-muted ${wideLabel ? "min-w-label" : "w-label"}`}>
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

/** Rows that answer one question in one field box: Date with Repeat, Next payment with How often (R42). */
export function PickerGroup({ children }: { children: ReactNode }) {
  return (
    <div data-picker-group className="flex flex-col rounded-field border border-border-field bg-card px-3.5">
      {children}
    </div>
  );
}
