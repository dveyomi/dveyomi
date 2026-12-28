"use client";

import { useId, useState, type ReactNode } from "react";
import { BannerCard, Button, Chip, EmptyState, Icon, IconCircle, ListCard, ListPickerSheet, Money, focusRing } from "@/components/ds";
import { useI18n } from "@/i18n/client";
import { prefCookie } from "@/i18n/cookies";
import { daysBetween, type ExpensesSummary, type IsoDate } from "@/lib/calc";
import type { ExpenseTxn, ExpensesView } from "@/lib/data/expenses";
import type { UpcomingView } from "@/lib/data/recurring";
import type { Trip } from "@/lib/data/trips";
import { CategoryBreakdown, NeedsWantsCard } from "./Analytics";
import { ANALYTICS_SCOPE_COOKIE, type AnalyticsScope } from "./analyticsScope";
import { CategoryLooksProvider } from "./CategoryLooks";
import { categorySeries } from "./categoryIcon";
import { DayExpenses, DueDay } from "./DayExpenses";
import { analyticsView, spentCaptions } from "./expensesOverviewLogic";
import { PeriodFigures } from "./PeriodFigures";
import { SpentSourcesSheet } from "./SpentSourcesSheet";
import { TransactionList } from "./TransactionList";
import { TripList } from "./TripList";

/** The Expenses screen's sections (ExpensesOverview.tsx), each drawn from what the screen passes in. */

/** How many expenses Recent shows under the calendar (B1). */
const LATEST = 6;
/** How many trips the desktop Trips panel lists. */
const LATEST_TRIPS = 3;

/** No budget yet (A5, R118): back to setup. */
export function NoBudgetBanner() {
  const { m } = useI18n();
  return (
    <BannerCard
      icon={<IconCircle icon="gauge" tone="brand" />}
      title={m.setup.bannerTitle}
      detail={m.setup.bannerDetail}
      action={{ label: m.setup.bannerAction, href: "/onboarding?from=later" }}
    />
  );
}

/**
 * The calendar card's total: its caption (ⓘ opens where the money came from, FX4s; plain with no budget),
 * the amount, then the bills chip, or which day of the budget it is on its first day.
 */
export function SpentTotal({
  data,
  totalPence,
  bills,
  firstDayOf,
  noBudget,
}: {
  data: ExpensesView;
  totalPence: number;
  bills: string | null;
  /** The budget starting today, for "Day 1 of 30"; null on any other day. */
  firstDayOf: UpcomingView["period"] | null;
  noBudget: boolean;
}) {
  const { m, fmt } = useI18n();
  const o = m.overview;
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const caption = spentCaptions(m, fmt, data).calendar;
  return (
    <>
      <div className="flex flex-col items-center text-center">
        {noBudget ? (
          <span className="inline-flex min-h-8 items-center text-caption text-muted">{caption}</span>
        ) : (
          <button
            type="button"
            aria-haspopup="dialog"
            aria-label={o.sources.open}
            onClick={() => setSourcesOpen(true)}
            className={`inline-flex min-h-8 items-center justify-center gap-1 rounded-pill text-caption text-muted ${focusRing}`}
          >
            {caption}
            <Icon name="info" size="sm" />
          </button>
        )}
        {/* Its own line, so the bills chip sits under it for any amount and either language (R38a, B1). */}
        <span data-spent-total className="block">
          <Money pence={totalPence} size="card" remember={`spent:${data.window.current.start}`} />
        </span>
        {bills ? (
          <span className="mt-1.5">
            <Chip size="tap" tone="brand" href="/expenses/recurring">
              {bills}
            </Chip>
          </span>
        ) : firstDayOf ? (
          <span className="text-caption text-muted">{o.dayOf(1, daysBetween(firstDayOf.start, firstDayOf.end) + 1)}</span>
        ) : null}
      </div>
      <SpentSourcesSheet open={sourcesOpen} onClose={() => setSourcesOpen(false)} txns={data.transactions} period={data.window.current} />
    </>
  );
}

/** The tapped day: its expenses (B2, B13), or what is due when it is ahead with none yet (B3). */
export function DayPanel({ day, today, txns, due, returnTo, onShowRecent }: { day: IsoDate; today: IsoDate; txns: ExpenseTxn[]; due: UpcomingView["due"]; returnTo: string; onShowRecent: () => void }) {
  return due.length > 0 && txns.length === 0 ? (
    <DueDay key={day} day={day} items={due} onShowRecent={onShowRecent} />
  ) : (
    <DayExpenses key={day} day={day} today={today} txns={txns} returnTo={returnTo} onShowRecent={onShowRecent} />
  );
}

/** Recent: the newest six by day with See all, or an empty state (a welcome on a budget's first day, A4, and with no budget, A5). */
export function RecentPanel({
  txns,
  byDay,
  today,
  welcome,
  noBudget,
  isPeriod,
  returnTo,
  addHref,
  seeAllHref,
}: {
  txns: ExpenseTxn[];
  byDay: ExpensesSummary["byDay"];
  today: IsoDate;
  welcome: boolean;
  noBudget: boolean;
  isPeriod: boolean;
  returnTo: string;
  addHref: string;
  seeAllHref: string;
}) {
  const { m } = useI18n();
  const o = m.overview;
  const headingId = useId();
  const heading = (
    <h2 id={headingId} className="text-heading font-semibold">
      {o.recent}
    </h2>
  );
  if (welcome) {
    return (
      <ListCard labelledBy={headingId}>
        <div className="flex min-h-12 items-center">{heading}</div>
        <EmptyState icon="calendar" title={noBudget ? m.setup.nothingYet : o.freshTitle} body={o.freshBody} action={{ label: o.addAnExpense, href: addHref }} />
      </ListCard>
    );
  }
  if (txns.length === 0) {
    return (
      <ListCard startsWith="row">
        <EmptyState icon="calendar" title={o.none[isPeriod ? "period" : "month"]} body={o.tapDay} />
      </ListCard>
    );
  }
  return (
    <ListCard labelledBy={headingId}>
      <div className="flex min-h-12 items-center justify-between gap-3">
        {heading}
        <span className="-mr-4">
          <Button size="card" variant="text" href={seeAllHref}>
            {m.ds.seeAll}
          </Button>
        </span>
      </div>
      <TransactionList txns={txns.slice(0, LATEST)} dayTotals={byDay} today={today} returnTo={returnTo} />
    </ListCard>
  );
}

/** Analytics: the ring and categories, counting Everything or Budget only (remembered, B7g), then Needs and wants. */
export function AnalyticsPanel({ data, loading, today, initialScope, header, addHref }: { data: ExpensesView; /** Another period is loading. */ loading: boolean; today: IsoDate; initialScope: AnalyticsScope; header: ReactNode; addHref: string }) {
  const { m, fmt } = useI18n();
  const o = m.overview;
  const [scope, setScope] = useState<AnalyticsScope>(initialScope);
  const [scopeOpen, setScopeOpen] = useState(false);
  const { categories } = data;
  const names = new Map(categories.map((c) => [c.id, c.name]));
  const kinds = new Map(categories.map((c) => [c.id, c.kind]));
  const colours = categorySeries(categories.map((c) => ({ ...c, colour: c.colour ?? null })));
  const a = analyticsView(m, fmt, data, scope, today);

  function chooseScope(next: AnalyticsScope) {
    setScope(next);
    document.cookie = prefCookie(ANALYTICS_SCOPE_COOKIE, next);
  }

  return (
    <CategoryLooksProvider categories={categories}>
      <CategoryBreakdown
        loading={loading}
        summary={a.shown}
        names={names}
        caption={scope === "budget" ? o.ringFromBudget : spentCaptions(m, fmt, data).ring}
        colours={colours}
        counts={a.counts}
        header={header}
        addHref={addHref}
        comparison={a.comparison}
        sources={a.sources}
        scope={{ label: o.scope[scope], onOpen: () => setScopeOpen(true) }}
      />
      {a.budget.totalPence > 0 ? (
        <PeriodFigures loading={loading} skeleton={null}>
          <NeedsWantsCard summary={a.budget} kinds={kinds} names={names} incomePence={data.incomePence} />
        </PeriodFigures>
      ) : null}
      <ListPickerSheet
        title={o.scope.title}
        open={scopeOpen}
        onClose={() => setScopeOpen(false)}
        value={scope}
        onChange={chooseScope}
        pickCloses
        options={[
          { value: "everything", name: o.scope.everything, detail: o.scope.everythingDetail(fmt.money(a.everything.totalPence)) },
          { value: "budget", name: o.scope.budget, detail: o.scope.budgetDetail(fmt.money(a.budget.totalPence)) },
        ]}
      />
    </CategoryLooksProvider>
  );
}

/** The desktop view's latest trips, with All trips. */
export function TripsPanel({ trips, today }: { trips: Trip[]; today: IsoDate }) {
  const o = useI18n().m.overview;
  const headingId = useId();
  return (
    <div className="hidden lg:block">
      <ListCard labelledBy={headingId}>
        <div className="flex min-h-12 items-center justify-between gap-3">
          <h2 id={headingId} className="text-heading font-semibold">
            {o.trips}
          </h2>
          <span className="-mr-4">
            <Button size="card" variant="text" href="/expenses/trips">
              {o.allTrips}
            </Button>
          </span>
        </div>
        <TripList trips={trips.slice(0, LATEST_TRIPS)} today={today} label={o.latestTrips} />
      </ListCard>
    </div>
  );
}
