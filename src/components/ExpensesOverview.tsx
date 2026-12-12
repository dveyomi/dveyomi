"use client";

import { useI18n } from "@/i18n/client";
import { useId, useState } from "react";
import Link from "next/link";
import { ButtonLink, Card, EmptyState, Icon, Money, SegmentedTabs } from "@/components/ui";
import { focusRing } from "@/components/ui/focus";
import {
  summariseExpenses,
  type ExpenseRange,
  type IsoDate,
  type YearMonth,
} from "@/lib/calc";
import type { ExpensesView } from "@/lib/data/expenses";
import type { Trip } from "@/lib/data/trips";
import { CategoryBreakdown, ComparisonCard } from "./Analytics";
import { Calendar } from "./Calendar";
import { categorySeries } from "./categoryIcon";
import { DayExpenses } from "./DayExpenses";
import { ExpensesPeriodPicker } from "./ExpensesPeriodPicker";
import { LatestList } from "./TransactionList";
import { TripList } from "./TripList";

export type ExpensesTab = "calendar" | "analytics";

/** How many expenses the "latest" list shows under the calendar. */
const LATEST = 5;
/** How many trips the desktop Trips panel lists. */
const LATEST_TRIPS = 3;

/**
 * The Expenses URLs: ?range=period, ?month=YYYY-MM and ?view=analytics, each
 * left out at its default. `path` is /expenses, or /expenses/all for the full list.
 */
export function expensesHref({
  range,
  month,
  view = "calendar",
  path = "/expenses",
}: {
  range: ExpenseRange;
  month: YearMonth | null;
  view?: ExpensesTab;
  path?: string;
}) {
  const params = new URLSearchParams();
  if (range === "period") params.set("range", "period");
  if (month) params.set("month", month);
  if (view === "analytics") params.set("view", "analytics");
  const query = params.toString();
  return query ? `${path}?${query}` : path;
}

type ExpensesOverviewProps = {
  data: ExpensesView;
  today: IsoDate;
  initialView: ExpensesTab;
  /** The user's trips, latest first: the desktop calendar view lists a few (phones use the header's Trips link). */
  trips?: Trip[];
};

/**
 * The Expenses tab (§5.6) for a calendar month or a budget period. Phones get
 * Calendar / Analytics tabs; wider screens show both in one view. Under the
 * calendar: your recent expenses, or the tapped day's. Every total includes
 * fund-paid expenses and comes from calc's summariseExpenses.
 */
export function ExpensesOverview({ data, today, initialView, trips = [] }: ExpensesOverviewProps) {
  const tripsHeadingId = useId();
  const recentHeadingId = useId();
  const { m, fmt } = useI18n();
  const o = m.overview;
  const viewOptions = [
    { value: "calendar" as const, label: o.views.calendar },
    { value: "analytics" as const, label: o.views.analytics },
  ];
  const [view, setView] = useState(initialView);
  const [openDay, setOpenDay] = useState<IsoDate | null>(null);
  const { range, window: win, categories } = data;
  const { current, previous } = win;
  // A new period (picker or arrows) starts back on Recent.
  const windowKey = `${range}-${win.month}`;
  const [shownWindow, setShownWindow] = useState(windowKey);
  if (shownWindow !== windowKey) {
    setShownWindow(windowKey);
    setOpenDay(null);
  }

  const summary = summariseExpenses(data.transactions, current, previous, today);
  const inWindow = data.transactions.filter((t) => t.date >= current.start && t.date <= current.end);
  const dayCounts = new Map<IsoDate, number>();
  for (const t of inWindow) dayCounts.set(t.date, (dayCounts.get(t.date) ?? 0) + 1);
  const names = new Map(categories.map((c) => [c.id, c.name]));
  const colours = categorySeries(categories.map((c) => ({ ...c, colour: c.colour ?? null })));

  const isPeriod = range === "period";
  const unit = isPeriod ? "period" : "month";
  const spentCaption = isPeriod ? o.spentThisPeriod : o.spentIn(fmt.month(win.month));
  const returnTo = expensesHref({ range, month: win.month, view });
  const inProgress = today >= current.start && today <= current.end;

  function changeView(next: ExpensesTab) {
    setView(next);
    // Next.js keeps its router in sync with history.replaceState; no server round trip.
    window.history.replaceState(null, "", expensesHref({ range, month: win.month, view: next }));
  }

  const picker = <ExpensesPeriodPicker data={data} today={today} hrefFor={(r, mo) => expensesHref({ range: r, month: mo, view })} />;

  const breakdown = (
    <Card as="section" className="flex flex-col gap-4">
      <h2 className="text-caption font-semibold text-muted">{o.breakdown}</h2>
      <CategoryBreakdown summary={summary} names={names} caption={spentCaption} colours={colours} />
    </Card>
  );
  const comparisonCard = (
    <ComparisonCard comparison={summary.comparison} inProgress={inProgress} unit={unit} upcoming={today < current.start} />
  );
  const seeAll = (
    <Link
      href={expensesHref({ range, month: win.month, path: "/expenses/all" })}
      className={`flex min-h-12 items-center justify-between gap-3 rounded-md px-2 text-body font-semibold text-accent-fg hover:bg-card-raised ${focusRing}`}
    >
      {o.seeAllExpenses}
      <Icon name="chevron-right" />
    </Link>
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="lg:hidden">
        <SegmentedTabs label={o.view} options={viewOptions} value={view} onChange={changeView} />
      </div>

      <div role="tabpanel" aria-label={o.views[view]} className="grid items-start gap-4 lg:grid-cols-3 lg:gap-6">
        <div className={`${view === "calendar" ? "flex" : "hidden lg:flex"} flex-col gap-4 lg:col-span-2`}>
          <Card as="section" className="flex flex-col gap-4 px-1 md:px-5">
            <div className="flex flex-col gap-1 px-2 md:px-0">
              <span className="text-caption font-semibold text-muted">{spentCaption}</span>
              <Money pence={summary.totalPence} size="display" />
            </div>
            {view === "calendar" ? picker : null}
            <Calendar
              period={current}
              today={today}
              dayTotals={summary.byDay}
              dayCounts={dayCounts}
              selected={openDay}
              onSelect={(day) => setOpenDay((open) => (open === day ? null : day))}
            />
          </Card>
          {openDay ? (
            <DayExpenses
              key={openDay}
              day={openDay}
              txns={inWindow.filter((t) => t.date === openDay)}
              returnTo={returnTo}
              onShowRecent={() => setOpenDay(null)}
              footer={seeAll}
            />
          ) : inWindow.length === 0 ? (
            <Card as="section">
              <EmptyState icon="calendar" title={o.none[unit]} body={o.tapDay} />
            </Card>
          ) : (
            <Card as="section" labelledBy={recentHeadingId} className="flex flex-col gap-2 px-2">
              <h2 id={recentHeadingId} className="px-2 text-caption font-semibold text-muted">
                {o.recent}
              </h2>
              <LatestList txns={inWindow.slice(0, LATEST)} returnTo={returnTo} />
              {seeAll}
            </Card>
          )}
        </div>
        <div className={`${view === "analytics" ? "flex" : "hidden lg:flex"} flex-col gap-4`}>
          {view === "analytics" ? <Card>{picker}</Card> : null}
          {breakdown}
          {comparisonCard}
          {trips.length > 0 ? (
            <Card as="section" className="hidden flex-col gap-2 px-2 lg:flex">
              <div role="region" aria-labelledby={tripsHeadingId} className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-3 px-2">
                  <h2 id={tripsHeadingId} className="text-caption font-semibold text-muted">
                    {o.trips}
                  </h2>
                  <ButtonLink href="/expenses/trips" variant="ghost">
                    {o.allTrips}
                  </ButtonLink>
                </div>
                <TripList trips={trips.slice(0, LATEST_TRIPS)} today={today} label={o.latestTrips} />
              </div>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}
