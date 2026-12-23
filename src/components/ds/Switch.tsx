import { focusRing } from "./focus";
import { hitArea } from "./hitArea";

type Props = { label: string; checked: boolean; onChange: (checked: boolean) => void };

/** DS2 Switch: 51×31, for on/off settings. Brand when on. Its row (a form row) shows the label; this names it for screen readers. */
export function Switch({ label, checked, onChange }: Props) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`${hitArea} inline-flex h-switch-height w-switch-width shrink-0 items-center rounded-pill p-0.5 transition-colors ${
        checked ? "bg-accent" : "bg-border-field"
      } ${focusRing}`}
    >
      <span
        aria-hidden="true"
        className={`size-switch-thumb rounded-pill bg-accent-ink shadow-pill transition-transform motion-reduce:transition-none ${
          checked ? "translate-x-5" : "translate-x-0"
        }`}
      />
    </button>
  );
}
