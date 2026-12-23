import { focusRing } from "./focus";
import { RadioMark } from "./Radio";

type Option<T extends string> = { value: T; title: string; body: string; disabled?: boolean };

type Props<T extends string> = {
  label: string;
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
  /** "radio" (I6, A2p): a radio mark on the left of each card; the title stays in ink and the line Ink 2 when picked. */
  look?: "plain" | "radio";
  /** The group is named but its label isn't shown (A2p, inside its sheet's title; I6 shows its own heading). */
  hideLabel?: boolean;
};

/**
 * C10s "Where is it from?": a labelled radio group of full-width cards, each a 15/600 title over a 13
 * line. Picked: brand tint, a 1.5 brand edge, brand ink; the rest: Control edge on card, Ink 2 line.
 * A disabled card keeps its ink (its line says why) and can't be picked.
 */
export function ChoiceCards<T extends string>({ label, options, value, onChange, look = "plain", hideLabel = false }: Props<T>) {
  const radio = look === "radio";
  return (
    <div className="flex flex-col gap-2">
      {hideLabel ? null : <span className="text-label font-semibold text-muted">{label}</span>}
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
              className={`flex w-full rounded-field px-3.5 py-3 text-left disabled:cursor-not-allowed ${
                radio ? "min-h-row items-start gap-3" : "flex-col gap-0.5"
              } ${picked ? "border-selected border-accent-selected bg-accent-tint" : "border border-border-control bg-card"} ${focusRing}`}
            >
              {radio ? <RadioMark checked={picked} /> : null}
              <span className={radio ? "flex min-w-0 flex-1 flex-col gap-1" : "contents"}>
                <span className={`text-row font-semibold ${picked && !radio ? "text-accent-tint-ink" : "text-text"}`}>{o.title}</span>
                {/* The body is a sentence and may take two lines (C10s); the title never does. */}
                <span data-wraps className={`text-caption leading-snug ${picked && !radio ? "text-accent-tint-ink" : "text-muted"}`}>
                  {o.body}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
