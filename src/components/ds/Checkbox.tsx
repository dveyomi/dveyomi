import { hitArea } from "./hitArea";
import { Icon } from "./Icon";

type Props = {
  label: string;
  /** Hide the words when the row around the box already shows them. */
  hideLabel?: boolean;
  checked: boolean;
  onChange: (checked: boolean) => void;
};

/** DS2 Checkbox: 24, radius 6, for picking many (voice review). Empty has the Field border; ticked is brand filled. */
export function Checkbox({ label, hideLabel = false, checked, onChange }: Props) {
  return (
    <label className={`${hitArea} inline-flex cursor-pointer items-center gap-3 rounded-check has-focus-visible:outline-2 has-focus-visible:outline-solid has-focus-visible:outline-offset-2 has-focus-visible:outline-accent-fg`}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span
        aria-hidden="true"
        className={`flex size-checkbox shrink-0 items-center justify-center rounded-check border-2 ${
          checked ? "border-transparent bg-accent text-accent-ink" : "border-border-field bg-card"
        }`}
      >
        {checked ? <Icon name="check" size="sm" /> : null}
      </span>
      <span className={hideLabel ? "sr-only" : "text-row"}>{label}</span>
    </label>
  );
}
