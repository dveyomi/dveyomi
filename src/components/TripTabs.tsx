"use client";

import { useState, type ReactNode } from "react";
import { useI18n } from "@/i18n/client";
import { SegmentedTabs } from "@/components/ui";

export type TripView = "summary" | "expenses";

/**
 * A trip's Summary / Expenses switch (boards J11, TripExpenses). The view is kept in the address
 * (?view=expenses) without a round trip, so coming back from an expense lands on the same tab.
 */
export function TripTabs({ initial, summary, expenses }: { initial: TripView; summary: ReactNode; expenses: ReactNode }) {
  const t_ = useI18n().m.trips;
  const [view, setView] = useState<TripView>(initial);
  function change(next: TripView) {
    setView(next);
    const url = new URL(window.location.href);
    if (next === "expenses") url.searchParams.set("view", "expenses");
    else url.searchParams.delete("view");
    window.history.replaceState(null, "", url);
  }
  return (
    <div className="flex flex-col gap-4">
      <SegmentedTabs
        label={t_.viewLabel}
        options={[
          { value: "summary", label: t_.summaryTab },
          { value: "expenses", label: t_.expenses },
        ]}
        value={view}
        onChange={change}
      />
      {view === "summary" ? summary : expenses}
    </div>
  );
}
