"use client";

import { useI18n } from "@/i18n/client";
import { ButtonLink } from "@/components/ui";

/** The Trips page actions: Cash (moved here from the Expenses header) and New trip. */
export function TripsActions() {
  const { m } = useI18n();
  return (
    <div className="flex gap-2">
      <ButtonLink href="/expenses/cash" variant="secondary" icon="wallet">
        {m.cash.link}
      </ButtonLink>
      <ButtonLink href="/expenses/trips/new" variant="primary" icon="plus">
        {m.trips.newTrip}
      </ButtonLink>
    </div>
  );
}
