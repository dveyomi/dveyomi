"use client";

import { useI18n } from "@/i18n/client";
import { HeaderButton, ScreenHeader } from "@/components/ds";

/** The Expenses heading with its one labelled Trips button (B1): Cash lives on Trips, Import in the + menu, recurring under the calendar. */
export function ExpensesHeader() {
  const { m } = useI18n();
  return (
    <ScreenHeader
      kind="tab"
      title={m.overview.title}
      action={
        <HeaderButton href="/expenses/trips" icon="plane">
          {m.trips.title}
        </HeaderButton>
      }
    />
  );
}
