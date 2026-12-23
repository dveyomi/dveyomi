"use client";

import { useI18n } from "@/i18n/client";
import { daysBetween, type IsoDate } from "@/lib/calc";
import { Money } from "./Money";

/**
 * DS3 Day header, inside the card (13/600 Ink 2): "Today · Sun 13 Dec", "Yesterday · Sat 12 Dec", then
 * dates, with the day's total on the right (R60).
 */
type Props =
  | { date: IsoDate; today: IsoDate; totalPence: number; title?: undefined }
  /** The same header for a group that isn't a day: "Left to pay · by 23 Dec", "Every month" (E1, E2). */
  | { title: string; totalPence?: number; date?: undefined; today?: undefined };

export function DayHeader(props: Props) {
  const { m, fmt } = useI18n();
  let title = props.title;
  if (props.date !== undefined) {
    const diff = daysBetween(props.today, props.date);
    const near = diff === 0 ? m.dates.today : diff === -1 ? m.dates.yesterday : null;
    const day = fmt.shortDate(props.date);
    title = near ? m.ds.dayHeader(near, day) : day;
  }
  return (
    <div className="flex items-baseline justify-between gap-2 pt-3 pb-1 text-caption font-semibold text-muted">
      <h3 className="min-w-0 truncate">{title}</h3>
      {props.totalPence !== undefined ? <Money pence={props.totalPence} tone="neutral" /> : null}
    </div>
  );
}
