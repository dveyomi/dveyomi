import { focusRing } from "./focus";
import { Icon } from "./Icon";

type Tone = "spent" | "refund" | "unchecked" | "due";

type Props = {
  /** The day said in full, with what happened: "Tuesday 24 November, £42.10 spent". */
  label: string;
  /** "24", or "1 Dec" where the month changes inside a budget (B4). */
  day: string;
  state: "past" | "today" | "future";
  /** The tapped day: Ink, its list shows under the calendar (B2, B3, B13). */
  selected?: boolean;
  /** "£42", "+£20" (money back), "! £35" (a payment due and not added), or a payment due ahead. */
  amount?: { text: string; tone: Tone };
  /** How full the 3 bar is, from calc's dayBars; past the scale it stops with a break mark. */
  bar?: { percent: number; broken: boolean };
  /** Inside a trip: striped, with a small plane (B4). */
  trip?: boolean;
  onClick: () => void;
};

const amountLooks: Record<Tone, string> = {
  spent: "text-cell text-text",
  refund: "text-cell text-positive-fg",
  unchecked: "rounded-check border border-dashed border-warning-fg px-0.75 text-nano text-warning-fg",
  due: "rounded-check border border-dashed border-accent-soft px-0.75 text-nano text-accent-tint-ink",
};

/**
 * A calendar day (B1, B4): 52 tall, radius 10. Past days sit on the screen fill with the date (12/600)
 * over the amount (11/600) and a 3 bar; today is brand tint with a 2 brand border; days ahead are white
 * with the line border and the date in Ink 3, a payment due in a dashed brand chip. The tapped day is Ink.
 */
export function CalendarDay({ label, day, state, selected = false, amount, bar, trip = false, onClick }: Props) {
  const look = selected
    ? "bg-inverse"
    : state === "today"
      ? "border-2 border-accent-fg bg-accent-tint"
      : state === "future"
        ? "border border-border-line bg-card"
        : "bg-bg";
  const dateInk = selected ? "text-accent-ink" : state === "today" ? "text-accent-tint-ink" : state === "future" ? "text-muted-2" : "text-text";
  const amountLook = !amount
    ? ""
    : selected && (amount.tone === "due" || amount.tone === "unchecked")
      ? "rounded-check border border-dashed border-accent-ink px-0.75 text-nano text-accent-ink"
      : selected
        ? "text-cell text-accent-ink"
        : amountLooks[amount.tone];
  return (
    <button
      type="button"
      aria-label={label}
      aria-current={state === "today" ? "date" : undefined}
      aria-pressed={selected}
      onClick={onClick}
      className={`relative flex h-13 min-w-0 flex-col items-center gap-0.5 rounded-cell pt-1.25 ${look} ${trip && !selected ? "trip-stripes" : ""} ${focusRing}`}
    >
      <span className={`text-micro font-semibold whitespace-nowrap ${dateInk}`}>{day}</span>
      {amount ? <span className={`max-w-full truncate font-semibold whitespace-nowrap tabular-nums ${amountLook}`}>{amount.text}</span> : null}
      {bar ? (
        <span data-bar className="absolute inset-x-1.5 bottom-1.25 h-bar-cal rounded-pill bg-border-line">
          <span className="relative block h-full rounded-pill bg-accent-soft" style={{ width: `${bar.percent}%` }}>
            {bar.broken ? <span data-break className="absolute -top-0.5 right-3/10 h-1.75 w-0.75 -skew-x-20 bg-bg" /> : null}
          </span>
        </span>
      ) : null}
      {trip ? (
        <span data-trip className={`absolute top-0.5 right-0.75 ${selected ? "text-accent-ink" : "text-accent-fg"}`}>
          <Icon name="plane" size="2xs" />
        </span>
      ) : null}
    </button>
  );
}
