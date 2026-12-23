"use client";

import { useState } from "react";
import { useI18n } from "@/i18n/client";
import { Chip, EmptyState, Icon, ScreenHeader, SegmentedControl, focusRing } from "@/components/ds";
import { DebtsTab } from "./DebtsTab";
import { SavingTab, type SavingTrips } from "./SavingTab";
import { SpendingTab, type SpendingUpcoming } from "./SpendingTab";
import type { TripBannerData } from "./TripBanner";
import { addDays, looksLikeDebt, type BudgetSummary, type IsoDate, type Period } from "@/lib/calc";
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
  /** The Saving tab's Trips card (F1). */
  savingTrips?: SavingTrips;
  /** T1f's fund, picked with the page. */
  tripPromptFund?: { id: string; name: string } | null;
  today: IsoDate;
  /** A toast after returning from the category form or a delete. */
  /** An ended budget waiting for review (D1b). */
  review?: ReviewStatus;
  /** Every recurring payment due by the end of this budget, and those paid so far (R11). */
  upcoming?: SpendingUpcoming;
  /** While away: the trip's banner, at the top. */
  tripBanner?: TripBannerData | null;
  /** Categories with anything logged: their ⋯ offers Remove from budget, the others Delete category (R138). */
  inUse?: string[];
  /** What Move money could take from (other categories' spare money and savings), for D10n. */
  coverablePence?: number;
  /** A budget that starts short (an overspend carried from the last one, R112), and whether this is its first open (R113). */
  startsShort?: StartsShort | null;
};

export type StartsShort = { pence: number; firstOpen: boolean };

/**
 * The Budget tab (D1): the title with its status, Spending | Saving | Debts, then the tab. The tab
 * lives in `?tab=saving` / `?tab=debts` so it can be linked to.
 */
export function BudgetOverview({
  period,
  summary,
  categories,
  tab,
  saving,
  savingTrips = { now: null, coming: [] },
  tripPromptFund = null,
  debts = { debts: [], cleared: [] },
  today,
  review,
  upcoming,
  tripBanner,
  inUse = [],
  coverablePence,
  startsShort = null,
}: BudgetOverviewProps) {
  const { m, fmt } = useI18n();
  const b = m.budget;
  const [current, setCurrent] = useState<BudgetTab>(tab);
  // The a-day sheet (D1i, or ST1e on a budget that starts short), opened from the card or the pill.
  const [explain, setExplain] = useState(false);
  // Starts short only on the budget's own days 1–2 for the pill (R112); its −£X and sheet rows while it applies.
  const short = startsShort && startsShort.pence > 0 ? startsShort : null;
  const debtCategoryId = categories.find((c) => looksLikeDebt(c.name))?.id ?? null;

  function change(next: BudgetTab) {
    setCurrent(next);
    const url = new URL(window.location.href);
    if (next !== "spending") url.searchParams.set("tab", next);
    else url.searchParams.delete("tab");
    // Next.js keeps its router in sync with history.replaceState; no server round trip.
    window.history.replaceState(null, "", url);
  }

  return (
    <div className="flex flex-col gap-4">
      <ScreenHeader
        kind="tab"
        title={b.title}
        action={<StatusChip summary={summary} period={period} today={today} startsShortPence={short?.pence ?? 0} onExplain={() => setExplain(true)} />}
      />
      <BudgetTabsControl value={current} onChange={change} savingDot={waitingDot(saving, fmt.money, m.saving.waiting)} />
      <div role="tabpanel" aria-label={b.tabs[current]} className="flex flex-col gap-4">
        {current === "saving" ? (
          <SavingTab view={saving} today={today} leftToSpendPence={summary.leftToSpendPence} trips={savingTrips} tripPromptFund={tripPromptFund} />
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
            inUse={inUse}
            coverablePence={coverablePence}
            startsShort={short}
            explain={explain}
            onExplain={setExplain}
          />
        )}
      </div>
    </div>
  );
}

/**
 * A6 · Budget before setup (R118, R119): the same three tabs; Spending says "No budget yet" with Set up
 * budget (setup with ✕, A7), while Saving and Debts work as usual.
 */
export function NoBudgetOverview({ tab, saving, debts, today }: { tab: BudgetTab; saving: SavingView; debts: BudgetOverviewProps["debts"]; today: IsoDate }) {
  const { m } = useI18n();
  const b = m.budget;
  const [current, setCurrent] = useState<BudgetTab>(tab);
  function change(next: BudgetTab) {
    setCurrent(next);
    const url = new URL(window.location.href);
    if (next !== "spending") url.searchParams.set("tab", next);
    else url.searchParams.delete("tab");
    window.history.replaceState(null, "", url);
  }
  return (
    <div className="flex flex-col gap-4">
      <ScreenHeader kind="tab" title={b.title} />
      <BudgetTabsControl value={current} onChange={change} />
      <div role="tabpanel" aria-label={b.tabs[current]} className="flex flex-col gap-4">
        {current === "saving" ? (
          <SavingTab view={saving} today={today} leftToSpendPence={null} trips={{ now: null, coming: [] }} tripPromptFund={null} />
        ) : current === "debts" ? (
          <DebtsTab view={debts ?? { debts: [], cleared: [] }} debtCategoryId={null} today={today} />
        ) : (
          <EmptyState size="tab" icon="gauge" title={m.setup.noBudgetTitle} body={m.setup.noBudgetBody} action={{ label: m.setup.setUpBudget, href: "/onboarding?from=later" }} />
        )}
      </div>
    </div>
  );
}

/** Spending | Saving | Debts (R83), the same on the loading screen. */
export function BudgetTabsControl({ value, onChange, savingDot }: { value: BudgetTab; onChange: (tab: BudgetTab) => void; savingDot?: string }) {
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
        { value: "saving", label: b.tabs.saving, dot: savingDot },
        { value: "debts", label: b.tabs.debts },
      ]}
    />
  );
}

/**
 * D1w (R128): while savings wait to be moved into funds, the Saving tab has a small dot; what it says for
 * screen readers ("£400.00 waiting to be moved"). No dot once they're moved, or with nothing to move.
 */
function waitingDot(saving: SavingView, money: (p: number) => string, words: (amount: string) => string): string | undefined {
  const pence = saving.waiting.reduce((sum, w) => sum + w.savingsPence, 0);
  return pence > 0 ? words(money(pence)) : undefined;
}

/** Days 1–2 of a budget are its own first two days, not the calendar's (R112, R30). */
const onDayOneOrTwo = (period: Period, today: IsoDate) => today >= period.start && today <= addDays(period.start, 1);

/**
 * The one status pill (R129, DP): the first that's true wins. 1 Over budget · 2 Action required (on
 * D1b it is the review banner's pill) · 3 "N categories over" · 4 Tight · 5 "Starts £X short" ·
 * 6 Spending fast · 7 New budget · 8 On track. No "1 category low". With no categories yet there is
 * nothing to be on track with (D11).
 */
function StatusChip({
  summary,
  period,
  today,
  startsShortPence,
  onExplain,
}: {
  summary: BudgetSummary;
  period: Period;
  today: IsoDate;
  startsShortPence: number;
  onExplain: () => void;
}) {
  const { m, fmt } = useI18n();
  if (summary.status === "out_of_budget") {
    return (
      <Chip size="header" tone="danger">
        {m.ui.overBudget}
      </Chip>
    );
  }
  const over = summary.categories.filter((f) => !f.noBudget && f.overPence > 0).length;
  // Amber heads-ups, each with the alert icon so status is never colour alone; Spending fast keeps D2's word-only chip.
  if (over > 0) {
    return (
      <Chip size="header" tone="warning">
        <Icon name="alert" size="sm" />
        {m.budget.categoriesOver(over)}
      </Chip>
    );
  }
  if (summary.status === "tight") {
    return (
      <Chip size="header" tone="warning">
        <Icon name="alert" size="sm" />
        {m.ui.status.tight}
      </Chip>
    );
  }
  if (startsShortPence > 0 && onDayOneOrTwo(period, today)) {
    // It opens what explains it: ST1e.
    return (
      <button type="button" aria-haspopup="dialog" onClick={onExplain} className={`rounded-pill ${focusRing}`}>
        <Chip size="header" tone="warning">
          <Icon name="alert" size="sm" />
          {m.budget.startsShort(fmt.money(startsShortPence))}
        </Chip>
      </button>
    );
  }
  if (summary.status === "spending_fast") {
    return (
      <Chip size="header" tone="warning">
        {m.ui.status.spending_fast}
      </Chip>
    );
  }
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
