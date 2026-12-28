"use client";

import { useState, type ReactNode } from "react";
import { Card, SegmentedControl } from "@/components/ds";
import { useI18n } from "@/i18n/client";
import type { IsoDate } from "@/lib/calc";
import type { ExpensesView } from "@/lib/data/expenses";
import type { UpcomingView } from "@/lib/data/recurring";
import type { Trip } from "@/lib/data/trips";
import type { AnalyticsScope } from "./analyticsScope";
import { Calendar } from "./Calendar";
import { CategoryLooksProvider } from "./CategoryLooks";
import { ComingUp } from "./ComingUp";
import { billsLine, dueOn, expensesHref, periodView, tripDaysIn, type ExpensesTab } from "./expensesOverviewLogic";
import { AnalyticsPanel, DayPanel, NoBudgetBanner, RecentPanel, SpentTotal, TripsPanel } from "./expensesOverviewParts";
import { CalendarSkeleton, ExpenseRowsCard } from "./ExpensesLoading";
import { ExpensesPeriodPicker } from "./ExpensesPeriodPicker";
import { KeptExpenseToast } from "./KeptExpenseToast";
import { PeriodFigures } from "./PeriodFigures";
import { usePeriodSwitch } from "./usePeriodSwitch";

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
  const { m, fmt } = useI18n();
  const o = m.overview;
  const [view, setView] = useState(initialView);
  const [openDay, setOpenDay] = useState<IsoDate | null>(null);
  const { range, window: win, categories } = data;
  const { current } = win;
  const period = usePeriodSwitch({ range, month: win.month });
  // A new period (picker or arrows) starts back on Recent.
  const windowKey = `${range}-${win.month}`;
  const [shownWindow, setShownWindow] = useState(windowKey);
  if (shownWindow !== windowKey) {
    setShownWindow(windowKey);
    setOpenDay(null);
  }

  const { summary, inWindow, dayCounts, dueNow, dueDays, inviteRules, hasRules, firstDay, welcome } = periodView(data, today, upcoming, noBudget);
  const returnTo = expensesHref({ range, month: win.month, view });
  const addHref = `/expenses/new?returnTo=${encodeURIComponent(returnTo)}`;

  function changeView(next: ExpensesTab) {
    setView(next);
    // Next.js keeps its router in sync with history.replaceState; no server round trip.
    window.history.replaceState(null, "", expensesHref({ range, month: win.month, view: next }));
  }

  const picker = <ExpensesPeriodPicker data={data} period={period} today={today} hrefFor={(r, mo) => expensesHref({ range: r, month: mo, view })} />;
  const invite = !openDay && inviteRules ? <ComingUp items={[]} hasRules={false} /> : null;

  return (
    <div className="flex flex-col gap-4">
      {noBudget ? <NoBudgetBanner /> : null}
      <div className="lg:hidden">
        <SegmentedControl
          size="screen"
          label={o.view}
          options={[
            { value: "calendar" as const, label: o.views.calendar },
            { value: "analytics" as const, label: o.views.analytics },
          ]}
          value={view}
          onChange={changeView}
        />
      </div>
      {ask}
      <KeptExpenseToast today={today} />

      <div role="tabpanel" aria-label={o.views[view]} className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3 lg:gap-6">
        <div className={`${view === "calendar" ? "flex" : "hidden lg:flex"} flex-col gap-4 lg:col-span-2`}>
          <CategoryLooksProvider categories={categories}>
            <Card label={o.views.calendar} layout="flex flex-col gap-2.5">
              {view === "calendar" ? picker : null}
              <PeriodFigures loading={period.loading} skeleton={<CalendarSkeleton />} layout="flex flex-col gap-2.5">
                <SpentTotal
                  data={data}
                  totalPence={summary.totalPence}
                  bills={billsLine(m, fmt, dueNow, upcoming, noBudget)}
                  firstDayOf={firstDay && upcoming ? upcoming.period : null}
                  noBudget={noBudget}
                />
                <Calendar
                  period={current}
                  today={today}
                  dayTotals={summary.byDay}
                  dayCounts={dayCounts}
                  selected={openDay}
                  due={dueDays}
                  tripDays={tripDaysIn(trips, current)}
                  onSelect={(day) => setOpenDay((open) => (open === day ? null : day))}
                />
              </PeriodFigures>
            </Card>
            <PeriodFigures loading={period.loading} skeleton={<ExpenseRowsCard />}>
              {/* Nothing set up: Coming up stays as an invitation, above Recent (E3), or under it on A4's welcome. */}
              {!welcome ? invite : null}
              {openDay ? (
                <DayPanel
                  today={today}
                  day={openDay}
                  txns={inWindow.filter((t) => t.date === openDay)}
                  due={dueOn(openDay, today, dueNow, upcoming)}
                  returnTo={returnTo}
                  onShowRecent={() => setOpenDay(null)}
                />
              ) : (
                <RecentPanel
                  txns={inWindow}
                  byDay={summary.byDay}
                  today={today}
                  welcome={welcome}
                  noBudget={noBudget}
                  isPeriod={range === "period"}
                  returnTo={returnTo}
                  addHref={addHref}
                  seeAllHref={expensesHref({ range, month: win.month, path: "/expenses/all" })}
                />
              )}
              {welcome ? invite : null}
            </PeriodFigures>
          </CategoryLooksProvider>
          {!openDay && hasRules ? <ComingUp items={dueNow} hasRules /> : null}
        </div>
        <div className={`${view === "analytics" ? "flex" : "hidden lg:flex"} flex-col gap-4`}>
          <AnalyticsPanel data={data} loading={period.loading} today={today} initialScope={initialScope} header={view === "analytics" ? picker : undefined} addHref={addHref} />
          {trips.length > 0 ? <TripsPanel trips={trips} today={today} /> : null}
        </div>
      </div>
    </div>
  );
}
