"use client";

import { useState } from "react";
import { useI18n } from "@/i18n/client";
import { Chip, Icon, ScreenHeader, SegmentedControl, Toast } from "@/components/ds";
import { DebtsTab } from "./DebtsTab";
import { SavingTab } from "./SavingTab";
import { SpendingTab, type SpendingUpcoming } from "./SpendingTab";
import type { TripBannerData } from "./TripBanner";
import { looksLikeDebt, type BudgetSummary, type IsoDate, type Period } from "@/lib/calc";
import type { DebtsView } from "@/lib/data/debts";
import type { SavingView } from "@/lib/data/funds";
import type { ReviewStatus } from "@/lib/data/review";
import type { CategoryRow } from "@/lib/data/types";

export type BudgetTab = "spending" | "saving" | "debts";

type BudgetOverviewProps = {
  period: Period;
  summary: BudgetSummary;
  categories: CategoryRow[];
  tab: BudgetTab;
  /** The Debts tab: debts still being paid and those paid off. */
  debts?: DebtsView;
  /** The Saving tab's funds and waiting savings. */
  saving: SavingView;
  today: IsoDate;
  /** A toast after returning from the category form or a delete. */
  notice?: "saved" | "deleted";
  /** An ended budget waiting for review (D1b). */
  review?: ReviewStatus;
  /** Every recurring payment due by the end of this budget, and those paid so far (R11). */
  upcoming?: SpendingUpcoming;
  /** While away: the trip's banner, at the top. */
  tripBanner?: TripBannerData | null;
};

/**
 * The Budget tab (D1): the title with its status, Spending | Saving | Debts, then the tab. The tab
 * lives in `?tab=saving` / `?tab=debts` so it can be linked to.
 */
export function BudgetOverview({ period, summary, categories, tab, saving, debts = { debts: [], cleared: [] }, today, notice, review, upcoming, tripBanner }: BudgetOverviewProps) {
  const { m } = useI18n();
  const b = m.budget;
  const [current, setCurrent] = useState<BudgetTab>(tab);
  const debtCategoryId = categories.find((c) => looksLikeDebt(c.name))?.id ?? null;

  function change(next: BudgetTab) {
    setCurrent(next);
    const url = new URL(window.location.href);
    if (next !== "spending") url.searchParams.set("tab", next);
    else url.searchParams.delete("tab");
    url.searchParams.delete("saved");
    url.searchParams.delete("deleted");
    // Next.js keeps its router in sync with history.replaceState; no server round trip.
    window.history.replaceState(null, "", url);
  }

  return (
    <div className="flex flex-col gap-4">
      <ScreenHeader kind="tab" title={b.title} action={<StatusChip summary={summary} period={period} today={today} />} />
      <BudgetTabsControl value={current} onChange={change} />
      <div role="tabpanel" aria-label={b.tabs[current]} className="flex flex-col gap-4">
        {current === "saving" ? (
          <SavingTab view={saving} today={today} />
        ) : current === "debts" ? (
          <DebtsTab view={debts} debtCategoryId={debtCategoryId} today={today} />
        ) : (
          <SpendingTab
            period={period}
            summary={summary}
            categories={categories}
            today={today}
            review={review}
            upcoming={upcoming ?? { due: [], paid: [], hasRules: false }}
            tripBanner={tripBanner}
          />
        )}
      </div>
      {notice ? <Toast message={notice === "saved" ? m.notices.saved : m.notices.deleted} /> : null}
    </div>
  );
}

/** Spending | Saving | Debts (R83), the same on the loading screen. */
export function BudgetTabsControl({ value, onChange }: { value: BudgetTab; onChange: (tab: BudgetTab) => void }) {
  const { m } = useI18n();
  const b = m.budget;
  return (
    <SegmentedControl
      label={b.view}
      size="screen"
      value={value}
      onChange={onChange}
      options={[
        { value: "spending", label: b.tabs.spending },
        { value: "saving", label: b.tabs.saving },
        { value: "debts", label: b.tabs.debts },
      ]}
    />
  );
}

/** "✓ On track", "Spending fast", "Tight", "Over budget", or "New budget" on a budget's first day; nothing good to say with no categories yet. */
function StatusChip({ summary, period, today }: { summary: BudgetSummary; period: Period; today: IsoDate }) {
  const { m } = useI18n();
  if (summary.status === "out_of_budget") {
    return (
      <Chip size="header" tone="danger">
        {m.ui.overBudget}
      </Chip>
    );
  }
  // Amber heads-ups: a category over its limit or wants ahead of pace (Spending fast), or essentials
  // and bills that don't fit in what's left (Tight, R12). Red is only for money spent past the budget.
  // Tight has no board, so it follows the rule that status is never colour alone: a ⚠ and the word.
  // Spending fast keeps D2's word-only chip.
  if (summary.status === "spending_fast" || summary.status === "tight") {
    return (
      <Chip size="header" tone="warning">
        {summary.status === "tight" ? <Icon name="alert" size="sm" /> : null}
        {m.ui.status[summary.status]}
      </Chip>
    );
  }
  // With no categories yet there is nothing to be on track with (D11).
  if (summary.categories.length === 0) return null;
  if (today === period.start) {
    return (
      <Chip size="header" tone="positive">
        {m.budget.newBudget}
      </Chip>
    );
  }
  return (
    <Chip size="header" tone="positive">
      <Icon name="check" size="sm" />
      {m.ui.status.on_track}
    </Chip>
  );
}
