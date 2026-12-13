"use client";

import { useI18n } from "@/i18n/client";
import { ButtonLink } from "@/components/ui";

/** The Expenses heading with its one labelled Trips button (Cash lives on Trips, Import in the + menu, recurring under the calendar). */
export function ExpensesHeader() {
  const { m } = useI18n();
  return (
    <div className="flex items-center justify-between gap-3">
      <h1 className="text-title font-semibold text-text">{m.overview.title}</h1>
      <ButtonLink href="/expenses/trips" variant="secondary" icon="plane">
        {m.trips.title}
      </ButtonLink>
    </div>
  );
}
