import { hitArea } from "./hitArea";

type Props<T extends string> = {
  name: string;
  value: T;
  label: string;
  /** Hide the words when the row around the radio already shows them. */
  hideLabel?: boolean;
  checked: boolean;
  onChange: (value: T) => void;
  /** "row" (I2's Language card): the whole 52 row is the radio, the name first and the ring at the end. */
  look?: "inline" | "row";
};

/** DS2 Radio: 22. A filled brand ring when picked, a 2px Field ring when empty (R74). A native radio, so the arrow keys work. */
export function Radio<T extends string>({ name, value, label, hideLabel = false, checked, onChange, look = "inline" }: Props<T>) {
  if (look === "row")
    return (
      <label className="flex min-h-picker w-full cursor-pointer items-center gap-3 border-b border-border last:border-b-0 has-focus-visible:outline-2 has-focus-visible:outline-solid has-focus-visible:outline-offset-2 has-focus-visible:outline-accent-fg">
        <input type="radio" name={name} value={value} checked={checked} onChange={() => onChange(value)} className="peer sr-only" />
        <span className="min-w-0 flex-1 truncate text-row">{label}</span>
        <RadioMark checked={checked} />
      </label>
    );
  return (
    <label className={`${hitArea} inline-flex cursor-pointer items-center gap-3 has-focus-visible:outline-2 has-focus-visible:outline-solid has-focus-visible:outline-offset-2 has-focus-visible:outline-accent-fg rounded-pill`}>
      <input type="radio" name={name} value={value} checked={checked} onChange={() => onChange(value)} className="peer sr-only" />
      <RadioMark checked={checked} />
      <span className={hideLabel ? "sr-only" : "text-row"}>{label}</span>
    </label>
  );
}

/** The radio's ring on its own, for a row that is itself the radio (the list picker, PK2). */
export function RadioMark({ checked }: { checked: boolean }) {
  return (
    <span
      data-radio-mark
      aria-hidden="true"
      className={`flex size-radio shrink-0 items-center justify-center rounded-pill ${checked ? "bg-accent-selected" : "border-2 border-border-field bg-card"}`}
    >
      {checked ? <span className="size-2 rounded-pill bg-card" /> : null}
    </span>
  );
}
