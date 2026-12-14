import { daysBetween, formatDayMonth, type IsoDate } from "./dates";
import type { Locale } from "@/lib/locale";
import type { TripRange } from "./trips";

/** Spending per day across trips: everything spent over every day, to the penny; null with no days. */
export function averagePerDay(trips: { spentPence: number; days: number }[]): number | null {
  const days = trips.reduce((sum, t) => sum + t.days, 0);
  if (days <= 0) return null;
  return Math.round(trips.reduce((sum, t) => sum + t.spentPence, 0) / days);
}

/** Days of the trip so far, today included: 0 before it starts, all of it once it has ended. */
export function tripDaysSoFar(range: TripRange, today: IsoDate): number {
  if (today < range.start) return 0;
  const last = today < range.end ? today : range.end;
  return daysBetween(range.start, last) + 1;
}

/** This trip's spending a day against the user's other trips (within 50p counts as the same). */
export function comparePerDay(thisPence: number, othersPence: number): { direction: "less" | "more" | "same"; diffPence: number } {
  const diffPence = Math.abs(thisPence - othersPence);
  if (diffPence <= 50) return { direction: "same", diffPence };
  return { direction: thisPence < othersPence ? "less" : "more", diffPence };
}

/** How a trip was paid for: card and cash totals, with whole percentages that add up to 100. */
export function paidSplit(txns: { amountPence: number; paidWith: "card" | "cash" }[]) {
  const cashPence = txns.reduce((sum, t) => sum + (t.paidWith === "cash" ? t.amountPence : 0), 0);
  const cardPence = txns.reduce((sum, t) => sum + (t.paidWith === "cash" ? 0 : t.amountPence), 0);
  const total = cardPence + cashPence;
  if (total <= 0) return { cardPence: 0, cashPence: 0, cardPercent: 0, cashPercent: 0 };
  const cardPercent = Math.round((cardPence / total) * 100);
  return { cardPence, cashPence, cardPercent, cashPercent: 100 - cardPercent };
}

/** A trip's dates without the year, for a list row: "4–18 Apr", "4 Dec – 15 Jan", "20 May". */
export function shortTripRange(start: IsoDate, end: IsoDate, locale: Locale = "en-GB"): string {
  const to = formatDayMonth(end, locale);
  if (start === end) return to;
  if (locale === "en-GB" && start.slice(0, 7) === end.slice(0, 7)) return `${Number(start.slice(8))}–${to}`;
  return `${formatDayMonth(start, locale)} – ${to}`;
}
