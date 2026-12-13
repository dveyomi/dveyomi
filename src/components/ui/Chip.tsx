import { focusRing } from "./focus";

type ChipProps = {
  label: string;
  selected?: boolean;
  onClick?: () => void;
  disabled?: boolean;
};

/** A compact toggleable filter, e.g. a category above a list: white with an edge, dark when on. */
export function Chip({ label, selected = false, onClick, disabled }: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex min-h-11 shrink-0 items-center rounded-pill border px-4 text-label font-semibold whitespace-nowrap transition-colors disabled:opacity-40 ${focusRing} ${selected ? "border-text bg-text text-card" : "border-border-field bg-card text-text hover:bg-card-raised"}`}
    >
      {label}
    </button>
  );
}
