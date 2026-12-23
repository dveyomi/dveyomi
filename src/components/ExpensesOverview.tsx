"use client";

import { useI18n } from "@/i18n/client";
import { useId, useState, type ReactNode } from "react";
import { BannerCard, Button, Card, Chip, EmptyState, Icon, IconCircle, ListCard, ListPickerSheet, Money, SegmentedControl, focusRing } from "@/components/ds";
import { prefCookie } from "@/i18n/cookies";
import {
  addDays,
  budgetOnly,
  categoryChanges,
  categorySource,
  totalChange,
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
import { CategoryBreakdown, NeedsWantsCard } from "./Analytics";
import { Calendar } from "./Calendar";
import { categorySeries } from "./categoryIcon";
import { ComingUp } from "./ComingUp";
import { DayExpenses, DueDay } from "./DayExpenses";
import { ExpensesPeriodPicker } from "./ExpensesPeriodPicker";
import { TransactionList } from "./TransactionList";
import { CategoryLooksProvider } from "./CategoryLooks";
import { TripList } from "./TripList";
import { KeptExpenseToast } from "./KeptExpenseToast";
import { SpentSourcesSheet } from "./SpentSourcesSheet";
import { ANALYTICS_SCOPE_COOKIE, type AnalyticsScope } from "./analyticsScope";

export type ExpensesTab = "calendar" | "analytics";


/** How many expenses Recent shows under the calendar (B1). */
const LATEST = 6;
/** How many trips the desktop Trips panel lists. */
const LATEST_TRIPS = 3;

/**
 * The Expenses URLs: ?range=month, ?month=YYYY-MM and ?view=analytics, each left out at its default
 * (this budget, the calendar). `path` is /expenses, or /expenses/all for the full list.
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
  if (range === "month") params.set("range", "month");
  if (month) params.set("month", month);
  if (view === "analytics") params.set("view", "analytics");
  const query = params.toString();
  return query ? `${path}?${query}` : path;
}

type ExpensesOverviewProps = {
  data: ExpensesView;
  today: IsoDate;
  initialView: ExpensesTab;
  /** The user's trips, latest first: their days are striped; the desktop view lists a few. */
  trips?: Trip[];
  /** What is due and paid around the budget containing today: shown while the window shown holds today. */
  upcoming?: UpcomingView;
  /** Under the tabs: the "is this a recurring payment?" cards (E6). */
  ask?: ReactNode;
  /** Analytics' remembered choice (B7g); Everything unless Budget only was picked. */
  initialScope?: AnalyticsScope;
  /**
   * No budget yet (A5, R118, R119): a banner back to setup above the tabs, the calendar month with a plain
   * caption, and nothing that needs a budget (the bills chip).
   */
  noBudget?: boolean;
};

/**
 * The Expenses tab (B1–B4): Calendar / Analytics. The calendar card has the period row, what was spent,
 * the bills still to pay by the budget's end (it opens Recurring), and the grid. Under it: Recent (the
 * newest six by day, See all), or the tapped day (B2, B13), or what is due on a day ahead (B3); then
 * Coming up. Wider screens show both tabs side by side. Totals include fund-paid expenses.
 */
export function ExpensesOverview({ data, today, initialView, trips = [], upcoming, ask, initialScope = "everything", noBudget = false }: ExpensesOverviewProps) {
  const tripsHeadingId = useId();
  const recentHeadingId = useId();
  const { m, fmt } = useI18n();
  const o = m.overview;
  const viewOptions = [
    { value: "calendar" as const, label: o.views.calendar },
    { value: "analytics" as const, label: o.views.analytics },
  ];
  const [view, setView] = useState(initialView);
  const [scope, setScope] = useState<AnalyticsScope>(initialScope);
  const [scopeOpen, setScopeOpen] = useState(false);
  const [sourcesOpen, setSourcesOpen] = useState(false);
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
  const thisBudget = isPeriod && win.month === data.currentPeriodMonth;
  const spentCaption = thisBudget ? o.spentThisBudget : isPeriod ? o.spentThisPeriod : o.spentIn(fmt.month(win.month));
  // FX4: this budget's total reads "Spent ⓘ" (the period row names it); ⓘ opens where it came from (FX4s).
  const calendarCaption = thisBudget ? o.sources.caption : spentCaption;
  const returnTo = expensesHref({ range, month: win.month, view });
  const inProgress = today >= current.start && today <= current.end;
  // What is due shows only while the window shown holds today.
  const dueNow = inProgress && upcoming ? upcoming.due : [];
  const dueDays = upcoming && inProgress ? dueByDay([...upcoming.due, ...upcoming.next]) : undefined;
  const tripDays = new Map<IsoDate, string>();
  for (const trip of trips) {
    const from = trip.startDate > current.start ? trip.startDate : current.start;
    const to = trip.endDate < current.end ? trip.endDate : current.end;
    for (let d = from; d <= to; d = addDays(d, 1)) tripDays.set(d, trip.name);
  }
  const left = leftToPay(dueNow);
  const firstDay = !noBudget && inProgress && upcoming?.period.start === today;
  // A4 and A5: an empty Recent keeps its heading and the Coming up invitation goes under it.
  const welcome = inWindow.length === 0 && (firstDay || noBudget);
  const bills =
    !noBudget && left.count > 0 && upcoming ? m.ds.billsBy(fmt.money(left.totalPence), fmt.dayMonth(upcoming.period.end)) : null;
  const openDue = openDay && openDay > today ? dueNow.concat(upcoming?.next ?? []).filter((d) => d.date === openDay) : [];

  function changeView(next: ExpensesTab) {
    setView(next);
    // Next.js keeps its router in sync with history.replaceState; no server round trip.
    window.history.replaceState(null, "", expensesHref({ range, month: win.month, view: next }));
  }

  const picker = <ExpensesPeriodPicker data={data} today={today} hrefFor={(r, mo) => expensesHref({ range: r, month: mo, view })} />;

  const kinds = new Map(categories.map((c) => [c.id, c.kind]));
  // Analytics counts Everything (the Spent above, FX4) or Budget only (what Left to spend counts, B7f);
  // Needs and wants always count budget spending only (B7e).
  const budgetTxns = budgetOnly(data.transactions);
  const scoped = scope === "budget" ? budgetTxns : data.transactions;
  const scopedSummary = scope === "budget" ? summariseExpenses(budgetTxns, current, previous, today) : summary;
  const budgetSummary = scope === "budget" ? scopedSummary : summariseExpenses(budgetTxns, current, previous, today);
  const scopedInWindow = scoped.filter((t) => t.date >= current.start && t.date <= current.end);
  const counts = new Map<string, number>();
  for (const t of scopedInWindow) counts.set(t.categoryId, (counts.get(t.categoryId) ?? 0) + 1);
  const sources = new Map(
    scope === "budget"
      ? []
      : [...counts.keys()].flatMap((id) => {
          const src = categorySource(data.transactions, id, current);
          return src ? [[id, src] as const] : [];
        }),
  );
  const ringChange = totalChange(scoped, current, previous);
  const comparison = {
    total: !ringChange
      ? null
      : ringChange.kind === "more"
        ? o.ringChange.more(fmt.money(ringChange.pence))
        : ringChange.kind === "less"
          ? o.ringChange.less(fmt.money(ringChange.pence))
          : o.ringChange.same,
    against: ringChange ? o.comparedWith(isPeriod ? fmt.periodRange(previous.start, previous.end) : fmt.monthYear(previous.start.slice(0, 7))) : null,
    changes: categoryChanges(scoped, current, previous),
  };
  const everythingTotal = summary.totalPence;
  const budgetTotal = budgetSummary.totalPence;

  function chooseScope(next: AnalyticsScope) {
    setScope(next);
    document.cookie = prefCookie(ANALYTICS_SCOPE_COOKIE, next);
  }
  const seeAllHref = expensesHref({ range, month: win.month, path: "/expenses/all" });
  const addHref = `/expenses/new?returnTo=${encodeURIComponent(returnTo)}`;

  const dayPanel = openDay ? (
    openDue.length > 0 && !inWindow.some((t) => t.date === openDay) ? (
      <DueDay key={openDay} day={openDay} items={openDue} onShowRecent={() => setOpenDay(null)} />
    ) : (
      <DayExpenses key={openDay} day={openDay} txns={inWindow.filter((t) => t.date === openDay)} returnTo={returnTo} onShowRecent={() => setOpenDay(null)} />
    )
  ) : null;

  const recentPanel = welcome ? (
    <ListCard labelledBy={recentHeadingId}>
      <div className="flex min-h-12 items-center">
        <h2 id={recentHeadingId} className="text-heading font-semibold">
          {o.recent}
        </h2>
      </div>
      <EmptyState icon="calendar" title={noBudget ? m.setup.nothingYet : o.freshTitle} body={o.freshBody} action={{ label: o.addAnExpense, href: addHref }} />
    </ListCard>
  ) : inWindow.length === 0 ? (
      <ListCard startsWith="row">
        {firstDay ? (
          <EmptyState icon="calendar" title={o.freshTitle} body={o.freshBody} action={{ label: o.addAnExpense, href: addHref }} />
        ) : (
          <EmptyState icon="calendar" title={o.none[unit]} body={o.tapDay} />
        )}
      </ListCard>
    ) : (
      <ListCard labelledBy={recentHeadingId}>
        <div className="flex min-h-12 items-center justify-between gap-3">
          <h2 id={recentHeadingId} className="text-heading font-semibold">
            {o.recent}
          </h2>
          <span className="-mr-4">
            <Button size="card" variant="text" href={seeAllHref}>
              {m.ds.seeAll}
            </Button>
          </span>
        </div>
        <TransactionList txns={inWindow.slice(0, LATEST)} dayTotals={summary.byDay} today={today} returnTo={returnTo} />
      </ListCard>
    );

  return (
    <div className="flex flex-col gap-4">
      {noBudget ? (
        <BannerCard
          icon={<IconCircle icon="gauge" tone="brand" />}
          title={m.setup.bannerTitle}
          detail={m.setup.bannerDetail}
          action={{ label: m.setup.bannerAction, href: "/onboarding?from=later" }}
        />
      ) : null}
      <div className="lg:hidden">
        <SegmentedControl size="screen" label={o.view} options={viewOptions} value={view} onChange={changeView} />
      </div>
      {ask}
      <KeptExpenseToast today={today} />

      <div role="tabpanel" aria-label={o.views[view]} className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3 lg:gap-6">
        <div className={`${view === "calendar" ? "flex" : "hidden lg:flex"} flex-col gap-4 lg:col-span-2`}>
          <CategoryLooksProvider categories={categories}>
            <Card label={o.views.calendar} layout="flex flex-col gap-2.5">
              {view === "calendar" ? picker : null}
              <div className="flex flex-col items-center text-center">
                {noBudget ? (
                  <span className="inline-flex min-h-8 items-center text-caption text-muted">{calendarCaption}</span>
                ) : (
                  <button
                    type="button"
                    aria-haspopup="dialog"
                    aria-label={o.sources.open}
                    onClick={() => setSourcesOpen(true)}
                    className={`inline-flex min-h-8 items-center justify-center gap-1 rounded-pill text-caption text-muted ${focusRing}`}
                  >
                    {calendarCaption}
                    <Icon name="info" size="sm" />
                  </button>
                )}
                {/* Its own line, so the bills chip sits under it for any amount and either language (R38a, B1). */}
                <span data-spent-total className="block">
                  <Money pence={summary.totalPence} size="card" />
                </span>
                {bills ? (
                  <span className="mt-1.5">
                    <Chip size="tap" tone="brand" href="/expenses/recurring">
                      {bills}
                    </Chip>
                  </span>
                ) : firstDay && upcoming ? (
                  <span className="text-caption text-muted">{o.dayOf(1, daysBetween(upcoming.period.start, upcoming.period.end) + 1)}</span>
                ) : null}
              </div>
              <SpentSourcesSheet open={sourcesOpen} onClose={() => setSourcesOpen(false)} txns={data.transactions} period={current} />
              <Calendar
                period={current}
                today={today}
                dayTotals={summary.byDay}
                dayCounts={dayCounts}
                selected={openDay}
                due={dueDays}
                tripDays={tripDays}
                onSelect={(day) => setOpenDay((open) => (open === day ? null : day))}
              />
            </Card>
            {/* Nothing set up: Coming up stays as an invitation, above Recent (E3). */}
            {!welcome && !openDay && inProgress && upcoming && !upcoming.hasRules ? <ComingUp items={[]} hasRules={false} /> : null}
            {dayPanel ?? recentPanel}
            {welcome && !openDay && inProgress && upcoming && !upcoming.hasRules ? <ComingUp items={[]} hasRules={false} /> : null}
          </CategoryLooksProvider>
          {!openDay && inProgress && upcoming?.hasRules ? <ComingUp items={dueNow} hasRules /> : null}
        </div>
        <div className={`${view === "analytics" ? "flex" : "hidden lg:flex"} flex-col gap-4`}>
          <CategoryLooksProvider categories={categories}>
            <CategoryBreakdown
              summary={scopedSummary}
              names={names}
              caption={scope === "budget" ? o.ringFromBudget : thisBudget ? o.ringThisBudget : spentCaption}
              colours={colours}
              counts={counts}
              header={view === "analytics" ? picker : undefined}
              addHref={addHref}
              comparison={comparison}
              sources={sources}
              scope={{ label: o.scope[scope], onOpen: () => setScopeOpen(true) }}
            />
            {budgetSummary.totalPence > 0 ? <NeedsWantsCard summary={budgetSummary} kinds={kinds} names={names} incomePence={data.incomePence} /> : null}
            <ListPickerSheet
              title={o.scope.title}
              open={scopeOpen}
              onClose={() => setScopeOpen(false)}
              value={scope}
              onChange={chooseScope}
              pickCloses
              options={[
                { value: "everything", name: o.scope.everything, detail: o.scope.everythingDetail(fmt.money(everythingTotal)) },
                { value: "budget", name: o.scope.budget, detail: o.scope.budgetDetail(fmt.money(budgetTotal)) },
              ]}
            />
          </CategoryLooksProvider>
          {trips.length > 0 ? (
            <div className="hidden lg:block">
              <ListCard labelledBy={tripsHeadingId}>
                <div className="flex min-h-12 items-center justify-between gap-3">
                  <h2 id={tripsHeadingId} className="text-heading font-semibold">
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
          ) : null}
        </div>
      </div>
    </div>
  );
}

