"use client";

import { useI18n } from "@/i18n/client";
import { BannerCard, FlagCircle } from "@/components/ds";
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

/** While away (H3-1 on Expenses, H3-2 on Budget): "Taiwan · day 10 of 43", "£1,617.60 left · £47.57 a day", and Open. */
export function TripBanner({ banner }: { banner: TripBannerData }) {
  const { m, fmt } = useI18n();
  const t_ = m.trips;
  const { trip } = banner;
  const flag = trip.flag ?? flagFor(trip.name);
  const detail =
    banner.leftPence !== null && banner.perDayPence !== null
      ? banner.leftPence < 0
        ? t_.overBy(fmt.money(-banner.leftPence))
        : `${t_.leftLine(fmt.money(banner.leftPence))} · ${t_.aDay(fmt.money(banner.perDayPence))}`
      : t_.spentLine(fmt.money(banner.spentPence));
  return (
    <BannerCard
      icon={<FlagCircle flag={flag} size="banner" />}
      title={`${trip.name} · ${t_.dayOfLower(banner.dayIndex, banner.days)}`}
      detail={detail}
      action={{ label: t_.open, href: `/expenses/trips/${trip.id}`, chevron: true }}
    />
  );
}
