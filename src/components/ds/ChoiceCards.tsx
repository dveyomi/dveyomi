import { focusRing } from "./focus";

type Option<T extends string> = { value: T; title: string; body: string; disabled?: boolean };

type Props<T extends string> = {
  label: string;
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
};

/**
 * C10s "Where is it from?": a labelled radio group of full-width cards, each a 15/600 title over a 13
 * line. Picked: brand tint, a 1.5 brand edge, brand ink; the rest: Control edge on card, Ink 2 line.
 * A disabled card keeps its ink (its line says why) and can't be picked.
 */
export function ChoiceCards<T extends string>({ label, options, value, onChange }: Props<T>) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-label font-semibold text-muted">{label}</span>
      <div role="radiogroup" aria-label={label} className="flex flex-col gap-2">
        {options.map((o) => {
          const picked = o.value === value;
          return (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={picked}
              disabled={o.disabled}
              onClick={() => onChange(o.value)}
              className={`flex w-full flex-col gap-0.5 rounded-field px-3.5 py-3 text-left disabled:cursor-not-allowed ${
                picked ? "border-selected border-accent-fg bg-accent-tint" : "border border-border-control bg-card"
              } ${focusRing}`}
            >
              <span className={`text-row font-semibold ${picked ? "text-accent-tint-ink" : "text-text"}`}>{o.title}</span>
              {/* The body is a sentence and may take two lines (C10s); the title never does. */}
              <span data-wraps className={`text-caption leading-snug ${picked ? "text-accent-tint-ink" : "text-muted"}`}>
                {o.body}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
