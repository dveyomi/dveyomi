import type { ReactNode } from "react";

const paddings = {
  /** 16 all round: a summary or chart card. */
  card: "p-4",
  /** 16 at the sides, 4 above and below: a card of rows. */
  list: "px-4 py-1",
  /** 16 at the sides only: the screen sets what sits above and below. */
  sides: "px-4",
};

/**
 * DS3 card: white, radius 20, the card shadow. Screens use this, never the classes themselves, so a
 * change to the card reaches every screen. For a card of rows with a heading, ListCard.
 */
export function Card({
  label,
  labelledBy,
  padding = "card",
  layout = "",
  children,
}: {
  /** Names the card when no heading does. */
  label?: string;
  labelledBy?: string;
  padding?: keyof typeof paddings;
  /** Its own layout inside: "flex flex-col gap-3", "pt-1 pb-3.5". */
  layout?: string;
  children: ReactNode;
}) {
  return (
    <section aria-label={label} aria-labelledby={labelledBy} className={`rounded-lg bg-card shadow-card ${paddings[padding]} ${layout}`}>
      {children}
    </section>
  );
}
