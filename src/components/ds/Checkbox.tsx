import { hitArea } from "./hitArea";
import { Icon, type IconName } from "./Icon";
import { IconCircle, type CircleTone } from "./IconCircle";

type Props = {
  label: string;
  /** Hide the words when the row around the box already shows them. */
  hideLabel?: boolean;
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** "row" (A3's categories): a 64 list row, the circle, the name 15/500 and the box at the end; the row ticks. */
  look?: "box" | "row" | "lead";
  /** "lead" (H4-11's expenses): the second line, 13 Ink 2: "London–Taipei · Transport". */
  line?: string;
  /** "lead": what ends the row, 15/600: "£689.00". */
  end?: string;
  icon?: IconName;
  tone?: CircleTone;
};

function Box({ checked }: { checked: boolean }) {
  return (
    <span
      aria-hidden="true"
      data-box
      className={`flex size-checkbox shrink-0 items-center justify-center rounded-check border-2 ${
        checked ? "border-accent-selected bg-accent text-accent-ink" : "border-border-field bg-card"
      }`}
    >
      {checked ? <Icon name="check" size="sm" /> : null}
    </span>
  );
}

/** DS2 Checkbox: 24, radius 6, for picking many (voice review). Empty has the Field border; ticked is brand filled. */
export function Checkbox({ label, hideLabel = false, checked, onChange, look = "box", icon, tone = "brand", line, end }: Props) {
  if (look === "lead")
    return (
      <label className="flex min-h-row w-full cursor-pointer items-center gap-3 py-2.5 has-focus-visible:outline-2 has-focus-visible:outline-solid has-focus-visible:outline-offset-2 has-focus-visible:outline-accent-fg">
        <input
          type="checkbox"
          aria-label={[label, line, end].filter(Boolean).join(", ")}
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="sr-only"
        />
        <Box checked={checked} />
        {icon ? <IconCircle icon={icon} tone={tone} /> : null}
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate text-row font-medium">{label}</span>
          {line ? <span className="truncate text-caption text-muted">{line}</span> : null}
        </span>
        {end ? <span className="shrink-0 text-row font-semibold tabular-nums">{end}</span> : null}
      </label>
    );
  if (look === "row")
    return (
      <label className="flex min-h-row w-full cursor-pointer items-center gap-3 border-b border-border py-3 last:border-b-0 has-focus-visible:outline-2 has-focus-visible:outline-solid has-focus-visible:outline-offset-2 has-focus-visible:outline-accent-fg">
        <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="sr-only" />
        {icon ? <IconCircle icon={icon} tone={tone} /> : null}
        <span className="min-w-0 flex-1 truncate text-row font-medium">{label}</span>
        <Box checked={checked} />
      </label>
    );
  return (
    <label className={`${hitArea} inline-flex cursor-pointer items-center gap-3 rounded-check has-focus-visible:outline-2 has-focus-visible:outline-solid has-focus-visible:outline-offset-2 has-focus-visible:outline-accent-fg`}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <Box checked={checked} />
      <span className={hideLabel ? "sr-only" : "text-row"}>{label}</span>
    </label>
  );
}
