"use client";

import { useI18n } from "@/i18n/client";
import { useId, useState, type ReactNode } from "react";
import Link from "next/link";
import { ButtonLink, Card, EmptyState, Icon, Money, SegmentedTabs } from "@/components/ui";
import { focusRing } from "@/components/ui/focus";
import {
  addDays,
  daysBetween,
  dueByDay,
  leftToPay,
  summariseExpenses,
  type ExpenseRange,
  type IsoDate,
  type YearMonth,
} from "@/lib/calc";
import type { ExpensesView } from "@/lib/data/expenses";
import type { UpcomingView } from "@/lib/data/recurring";
import type { Trip } from "@/lib/data/trips";
import { CategoryBreakdown, ComparisonCard } from "./Analytics";
import { Calendar } from "./Calendar";
import { categorySeries } from "./categoryIcon";
import { ComingUp } from "./ComingUp";
import { DayExpenses } from "./DayExpenses";
import { DueDay } from "./DueDay";
import { ExpensesPeriodPicker } from "./ExpensesPeriodPicker";
import { TransactionList } from "./TransactionList";
import { CategoryLooksProvider } from "./CategoryLooks";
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
  /** What is due and paid around the budget containing today: shown while the window shown holds today. */
  upcoming?: UpcomingView;
  /** Under the tabs: the "is this a recurring payment?" cards (E6). */
  ask?: ReactNode;
};

/**
 * The Expenses tab (§5.6) for a calendar month or a budget period. Phones get
 * Calendar / Analytics tabs; wider screens show both in one view. Under the
 * calendar: your recent expenses, or the tapped day's. Every total includes
 * fund-paid expenses and comes from calc's summariseExpenses.
 */
export function ExpensesOverview({ data, today, initialView, trips = [], upcoming, ask }: ExpensesOverviewProps) {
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
  // What is due shows only while the window shown holds today.
  const dueNow = inProgress && upcoming ? upcoming.due : [];
  const dueDays = upcoming && inProgress ? dueByDay([...upcoming.due, ...upcoming.next]) : undefined;
  const uncheckedDays = new Set(inWindow.filter((t) => t.unchecked).map((t) => t.date));
  const tripDays = new Map<IsoDate, string>();
  for (const trip of trips) {
    const from = trip.startDate > current.start ? trip.startDate : current.start;
    const to = trip.endDate < current.end ? trip.endDate : current.end;
    for (let d = from; d <= to; d = addDays(d, 1)) tripDays.set(d, trip.name);
  }
  const left = leftToPay(dueNow);
  const budgetStart = upcoming?.period.start ?? (isPeriod ? current.start : null);
  const firstDay = inProgress && budgetStart === today;
  const budgetDays = upcoming ? daysBetween(upcoming.period.start, upcoming.period.end) + 1 : daysBetween(current.start, current.end) + 1;
  const u = m.recurring.upcoming;
  const underTotal =
    left.count > 0 && left.lastDate
      ? u.leftToPayBy(fmt.money(left.totalPence), fmt.dayMonth(left.lastDate))
      : firstDay
        ? o.dayOf(1, budgetDays)
        : null;
  const openDue = openDay && openDay > today ? dueNow.concat(upcoming?.next ?? []).filter((d) => d.date === openDay) : [];

  function changeView(next: ExpensesTab) {
    setView(next);
    // Next.js keeps its router in sync with history.replaceState; no server round trip.
    window.history.replaceState(null, "", expensesHref({ range, month: win.month, view: next }));
  }

  const picker = <ExpensesPeriodPicker data={data} today={today} hrefFor={(r, mo) => expensesHref({ range: r, month: mo, view })} />;

  const kinds = new Map(categories.map((c) => [c.id, c.kind]));
  const counts = new Map<string, number>();
  for (const t of inWindow) counts.set(t.categoryId, (counts.get(t.categoryId) ?? 0) + 1);
  const breakdown = (
    <section aria-label={o.breakdown}>
      <CategoryBreakdown summary={summary} names={names} caption={spentCaption} colours={colours} kinds={kinds} counts={counts} />
    </section>
  );
  const comparisonCard = (
    <ComparisonCard comparison={summary.comparison} inProgress={inProgress} unit={unit} upcoming={today < current.start} />
  );
  const seeAll = (
    <Link
      href={expensesHref({ range, month: win.month, path: "/expenses/all" })}
      className={`mx-2 mt-1 flex h-12 items-center justify-center gap-1 border-t border-border text-label font-semibold text-text ${focusRing}`}
    >
      {o.seeAllExpenses}
      <Icon name="chevron-right" size="sm" />
    </Link>
  );
  // Recent: the newest few, under a heading per day with that day's whole total.
  const recent = inWindow.slice(0, LATEST);


  return (
    <CategoryLooksProvider categories={categories}>
    <div className="flex flex-col gap-4">
      <div className="lg:hidden">
        <SegmentedTabs label={o.view} options={viewOptions} value={view} onChange={changeView} />
      </div>
      {ask}

      <div role="tabpanel" aria-label={o.views[view]} className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3 lg:gap-6">
        <div className={`${view === "calendar" ? "flex" : "hidden lg:flex"} flex-col gap-4 lg:col-span-2`}>
          <section className="flex flex-col gap-2.5 rounded-lg bg-card px-2 pt-3.5 pb-3 md:px-5">
            {view === "calendar" ? picker : null}
            <div className="flex flex-col items-center text-center">
              <span className="text-caption text-muted">{spentCaption}</span>
              <span className="text-total font-bold tracking-tight">
                <Money pence={summary.totalPence} />
              </span>
              {underTotal ? <span className="text-caption text-muted">{underTotal}</span> : null}
            </div>
            <Calendar
              period={current}
              today={today}
              dayTotals={summary.byDay}
              dayCounts={dayCounts}
              selected={openDay}
              due={dueDays}
              unchecked={uncheckedDays}
              tripDays={tripDays}
              onSelect={(day) => setOpenDay((open) => (open === day ? null : day))}
            />
          </section>
          {/* Nothing set up: Coming up stays as an invitation, above Recent (E3). */}
          {inProgress && upcoming && !upcoming.hasRules ? <ComingUp items={[]} hasRules={false} /> : null}
          {openDay && openDue.length > 0 && !inWindow.some((t) => t.date === openDay) ? (
            <DueDay key={openDay} day={openDay} items={openDue} onShowRecent={() => setOpenDay(null)} />
          ) : openDay ? (
            <DayExpenses
              key={openDay}
              day={openDay}
              txns={inWindow.filter((t) => t.date === openDay)}
              returnTo={returnTo}
              onShowRecent={() => setOpenDay(null)}
              footer={seeAll}
            />
          ) : inWindow.length === 0 && firstDay ? (
            <Card as="section">
              <EmptyState
                icon="calendar"
                title={o.freshTitle}
                body={o.freshBody}
                action={
                  <ButtonLink href={`/expenses/new?returnTo=${encodeURIComponent(returnTo)}`} variant="primary" icon="plus">
                    {o.addAnExpense}
                  </ButtonLink>
                }
              />
            </Card>
          ) : inWindow.length === 0 ? (
            <Card as="section">
              <EmptyState icon="calendar" title={o.none[unit]} body={o.tapDay} />
            </Card>
          ) : (
            <section aria-labelledby={recentHeadingId} className="flex flex-col rounded-lg bg-card px-2 pt-1.5 pb-2">
              <h2 id={recentHeadingId} className="flex min-h-11 items-center px-2 text-body font-semibold">
                {o.recent}
              </h2>
              <TransactionList txns={recent} dayTotals={summary.byDay} today={today} returnTo={returnTo} />
              {seeAll}
            </section>
          )}
          {inProgress && upcoming?.hasRules ? <ComingUp items={dueNow} hasRules /> : null}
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
    </CategoryLooksProvider>
  );
}
