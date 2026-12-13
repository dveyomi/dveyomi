"use client";

import Link from "next/link";
import { useI18n } from "@/i18n/client";
import { Icon } from "@/components/ui";
import { focusRing } from "@/components/ui/focus";
import { flagFor } from "@/lib/calc";

export type TripBannerData = {
  trip: { id: string; name: string; flag: string | null };
  dayIndex: number;
  days: number;
  spentPence: number;
  /** Spending money left and a day (trips with a budget); null for a trip that is only tracked. */
  leftPence: number | null;
  perDayPence: number | null;
};

/** While away (board T1b/T1c): "🇹🇼 Taiwan · Day 10 of 43 · £1,617.60 left · £48.25 a day", opening the trip. */
export function TripBanner({ banner }: { banner: TripBannerData }) {
  const { m, fmt } = useI18n();
  const t_ = m.trips;
  const { trip } = banner;
  const flag = trip.flag ?? flagFor(trip.name);
  const parts = [t_.dayOf(banner.dayIndex, banner.days)];
  if (banner.leftPence !== null && banner.perDayPence !== null) {
    parts.push(banner.leftPence < 0 ? t_.overBy(fmt.money(-banner.leftPence)) : t_.leftLine(fmt.money(banner.leftPence)), t_.aDay(fmt.money(banner.perDayPence)));
  } else parts.push(t_.spentLine(fmt.money(banner.spentPence)));
  return (
    <Link
      href={`/expenses/trips/${trip.id}`}
      className={`flex min-h-12 items-center gap-3 rounded-lg bg-accent-tint px-4 py-3 text-accent-tint-ink ${focusRing}`}
    >
      <span aria-hidden className="text-heading leading-none">
        {flag ?? <Icon name="plane" />}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-body font-semibold">{trip.name}</span>
        <span className="truncate text-caption">{parts.join(" · ")}</span>
      </span>
      <span className="text-caption font-semibold">{t_.open}</span>
      <Icon name="chevron-right" />
    </Link>
  );
}
