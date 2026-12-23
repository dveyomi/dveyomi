"use client";

import { useI18n } from "@/i18n/client";
import { focusRing } from "./focus";
import { hitArea } from "./hitArea";

type Props = {
  where: "trip" | "home";
  /** The trip's flag, "🇹🇼". */
  flag?: string;
  /** Money spent abroad ("NT$35"): always the trip's, so it can't be switched. */
  foreignAmount?: string;
  onToggle?: () => void;
};

/**
 * DS3 Trip / At home tag: a 24 chip under an amount that says where an expense counts. Sky "🇹🇼 Trip" or
 * Fill "At home"; tap to switch. A foreign amount ("🇹🇼 NT$35") is never a button (R72).
 */
export function TripTag({ where, flag, foreignAmount, onToggle }: Props) {
  const { m } = useI18n();
  const trip = where === "trip" || foreignAmount !== undefined;
  const classes = `inline-flex h-chip shrink-0 items-center rounded-pill px-2 text-micro font-semibold whitespace-nowrap ${
    trip ? "bg-sky-tint text-sky-ink" : "bg-card-raised text-muted"
  }`;
  const content = (
    <>
      {trip && flag ? <span aria-hidden="true" className="mr-1">{flag} </span> : null}
      <span>{foreignAmount ?? (trip ? m.ds.trip : m.ds.atHome)}</span>
    </>
  );
  if (foreignAmount !== undefined || !onToggle) return <span className={classes}>{content}</span>;
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={trip ? m.ds.moveToHome : m.ds.moveToTrip}
      className={`${hitArea} ${classes} ${focusRing}`}
    >
      {content}
    </button>
  );
}
