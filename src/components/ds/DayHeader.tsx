"use client";

import { useI18n } from "@/i18n/client";
import { daysBetween, type IsoDate } from "@/lib/calc";
import { Money } from "./Money";

/**
 * DS3 Day header, inside the card (13/600 Ink 2): "Today · Sun 13 Dec", "Yesterday · Sat 12 Dec", then
 * dates, with the day's total on the right (R60).
 */
export function DayHeader({ date, today, totalPence }: { date: IsoDate; today: IsoDate; totalPence: number }) {
  const { m, fmt } = useI18n();
  const diff = daysBetween(today, date);
  const near = diff === 0 ? m.dates.today : diff === -1 ? m.dates.yesterday : null;
  const day = fmt.shortDate(date);
  return (
    <div className="flex items-baseline justify-between gap-2 pt-3 pb-1 text-caption font-semibold text-muted">
      <h3 className="min-w-0 truncate">{near ? m.ds.dayHeader(near, day) : day}</h3>
      <Money pence={totalPence} tone="neutral" />
    </div>
  );
}
