"use client";

import Link from "next/link";
import { useId, type ReactNode } from "react";
import { useI18n } from "@/i18n/client";
import { BalanceCard, Button, Card, Chip, Emphasis, EmptyState, Icon, IconCircle, MiniCard, Money, PlanRow, ProgressBar, SplitBar, SummaryCard, Tip, focusRing } from "@/components/ds";
import {
  chartBuckets,
  comparePerDay,
  knownCostsPence,
  monthlyToSave,
  monthsToSave,
  paidSplit,
  runOutDate,
  summariseTrip,
  tripDaysSoFar,
  tripPace,
  tripPlan,
  tripSavingPace,
  type IsoDate,
  type TripPlan,
} from "@/lib/calc";
import { formatLocal } from "@/lib/cashCurrency";
import type { Trip, TripCash, TripCostView, TripTxn } from "@/lib/data/trips";
import { categoryIcon } from "./categoryIcon";
import { TripDayChart } from "./TripDayChart";
import { costLook, percentOf } from "./tripLooks";

export type { TripCash } from "@/lib/data/trips";

type TripSummaryTabProps = {
  trip: Trip;
  today: IsoDate;
  /** The trip's expenses, newest first. */
  txns: TripTxn[];
  costs: TripCostView[];
  /** What the trip's expenses come to, a booked cost's own expense left out (R134). */
  spentPence: number;
  /** The trip's own money (its fund), or null without one. */
  pot: { balancePence: number; openingPence: number } | null;
  /** The trip's own cash still in hand, a row per currency (`trip_cash`). */
  cash: TripCash[];
  /** Spending a day on the user's other trips, or null with none to compare. */
  othersAveragePence: number | null;
  /** Opens the Add a cost sheet (H1-11, H3-7). */
  onAddCost: () => void;
  /** Opens Add money for the trip's pot (FA1, from H3-10). */
  onTopUp?: () => void;
  /** Ended with a budget and money left: the leftover question, its green lines or quiet rows (H4-2, H4-3, H4-5b). */
  ending?: ReactNode;
  /** Ended: a card per currency of cash still in hand (H4-2, H4-8), under the top card. */
  cashCards?: ReactNode;
  /** On a trip with no budget, its expenses dated before it starts (R139): not in Spent so far or the chart. */
  paidBefore?: TripTxn[];
  /** Ended without the leftover card: what happened to the cash, inside You spent or Over the budget. */
  endedRows?: ReactNode;
  /** Ended and nothing left to ask about the leftover: Plan vs spent second (H4-3, H4-4, H4-5b), else last (H4-2). */
  vsSecond?: boolean;
  /** A cost added while away: "Your plans changed" with its Undo (H3-8), above the pot card. */
  changed?: ReactNode;
  /** The stops card (H3-16), when the trip has stops. */
  stops?: ReactNode;
};

const textAction = `inline-flex min-h-icon-button shrink-0 items-center text-label font-semibold whitespace-nowrap text-accent-fg ${focusRing}`;

/** A card's last row: a line, and a text action at its end (no arrow, R69). */
function Row({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex min-h-icon-button items-center justify-between gap-2 border-t border-border-line pt-3 text-label">
      <span className="min-w-0">{children}</span>
      {action}
    </div>
  );
}

function TextAction({ label, onClick, href }: { label: string; onClick?: () => void; href?: string }) {
  if (href !== undefined)
    return (
      <Link href={href} className={textAction}>
        {label}
      </Link>
    );
  return (
    <button type="button" onClick={onClick} className={textAction}>
      {label}
    </button>
  );
}

const pace = (plan: TripPlan, spentPence: number) => tripPace({ potPence: plan.spendingPence, spentPence, dayIndex: plan.dayIndex, days: plan.days });
const price = (c: TripCostView) => (c.booked && c.paidPence !== null ? c.paidPence : c.plannedPence);

/**
 * A trip's Summary tab. Coming up: what's saved and what to set aside (H2-2, H2-3, FX3), or with no budget
 * what's spent and an offer to save (H2-1). Away: the spending money left, a day, and the trip's money and
 * cash (H3-5, H3-6, H3-9, H3-10, H3-19), or with no budget what's spent (H3-5n). Ended: the leftover
 * question (H4-2) or what was spent (H4-1, H4-4, H4-5). Then the plan, stops, each day and how you paid.
 */
export function TripSummaryTab({ trip, today, txns, costs, spentPence, pot, cash, othersAveragePence, onAddCost, onTopUp, ending, cashCards, endedRows, vsSecond = false, changed, stops, paidBefore = [] }: TripSummaryTabProps) {
  const { m, fmt, locale } = useI18n();
  const t_ = m.trips;
  const v = m.tripView;
  const ids = { chart: useId(), paid: useId(), plan: useId(), vs: useId(), before: useId() };
  const range = { start: trip.startDate, end: trip.endDate };
  const stage = today < trip.startDate ? "before" : today > trip.endDate ? "after" : "during";
  const plan = tripPlan({ budgetPence: trip.budgetPence, costs, start: trip.startDate, end: trip.endDate }, spentPence, today);
  const daysSoFar = tripDaysSoFar(range, today);
  const tripDays = daysSoFar > 0 ? daysSoFar : 1;
  const perDay = Math.round(spentPence / tripDays);
  const todayPence = txns.reduce((sum, t) => sum + (t.date === today ? t.amountPence : 0), 0);
  const known = knownCostsPence(costs);
  const editHref = `/expenses/trips/${trip.id}/edit`;
  const cashText = cash.length > 0 ? cash.map((c) => formatLocal(c.leftLocal, c.currency, locale)).join(" · ") : null;
  const cashHome = cash.reduce((sum, c) => sum + c.leftHomePence, 0);
  const over = plan !== null && (stage === "after" ? plan.leftoverPence < 0 : plan.leftPence < 0);
  const pb = m.paidBefore;
  const before = plan === null ? paidBefore : [];
  const beforePence = before.reduce((sum, t) => sum + t.amountPence, 0);
  // "+ £1,101.00 paid before · £1,413.40 all in" under Spent so far (H4-15).
  const beforeLine = before.length > 0 ? <span className="mt-0.5 text-caption text-muted">{pb.paidLine(fmt.money(beforePence), fmt.money(spentPence + beforePence))}</span> : null;

  let top: ReactNode;
  if (stage === "before" && plan) top = <SavingCard trip={trip} today={today} pot={pot} />;
  else if (stage === "before")
    top = (
      <Card layout="flex flex-col gap-3">
        <div className="flex flex-col">
          <span className="text-caption text-muted">{t_.spentSoFar}</span>
          <Money pence={spentPence} size="card" />
          {beforeLine}
        </div>
        <p className="-mt-1 text-caption text-muted">{v.addedFrom(fmt.dayMonth(trip.startDate))}</p>
        <Row action={<TextAction label={t_.addCost} onClick={onAddCost} />}>{v.paidFlightsAlready}</Row>
      </Card>
    );
  else if (stage === "during" && plan && over) top = <OverCard plan={plan} spentPence={spentPence} onTopUp={trip.fundId ? onTopUp : undefined} />;
  else if (stage === "during" && plan) top = <PotCard plan={plan} spentPence={spentPence} daysSoFar={daysSoFar} today={today} onAddCost={onAddCost} />;
  else if (stage === "during")
    top = (
      <Card layout="flex flex-col gap-3">
        <div className="flex flex-col">
          <span className="text-caption text-muted">{t_.spentSoFar}</span>
          <Money pence={spentPence} size="card" />
          {beforeLine}
        </div>
        <p className="-mt-1 text-label">{t_.aDayToday(fmt.money(perDay), fmt.money(todayPence))}</p>
        <Row action={<TextAction label={t_.setBudget} href={`${editHref}?budget=1`} />}>
          <span className="text-muted">{othersAveragePence !== null ? t_.otherTrips(fmt.moneyWhole(othersAveragePence)) : null}</span>
        </Row>
      </Card>
    );
  else if (plan && over)
    top = (
      <OverCard plan={plan} spentPence={spentPence} ended budgetPence={trip.budgetPence ?? 0}>
        {endedRows}
      </OverCard>
    );
  else if (plan && ending) top = ending;
  else
    top = (
      <TripSpentCard
        spentPence={spentPence + known}
        spendingPence={spentPence}
        days={plan?.days ?? tripDays}
        costs={plan ? [] : costs}
        othersAveragePence={plan ? null : othersAveragePence}
      >
        {endedRows}
      </TripSpentCard>
    );

  const size = chartBuckets(trip.startDate, trip.endDate);
  const chartTitle = size === "day" ? t_.chartDay : size === "week" ? t_.chartWeek : t_.chartMonth;
  const split = paidSplit(txns);
  const anySpent = txns.length > 0;

  const chart =
    stage !== "before" && anySpent ? (
      <Card labelledBy={ids.chart} layout="flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id={ids.chart} className="text-heading font-semibold">
            {chartTitle}
          </h2>
          <span className="text-caption text-muted">{t_.averageADay(fmt.money(perDay))}</span>
        </div>
        <TripDayChart start={trip.startDate} end={trip.endDate} days={summariseTrip(txns, range).days} today={today} expensesHref={`/expenses/trips/${trip.id}?view=expenses`} />
      </Card>
    ) : null;

  const paid = anySpent ? (
    <Card labelledBy={ids.paid} layout="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3 text-label">
        <h2 id={ids.paid} className="font-semibold">
          {t_.howPaid}
        </h2>
        <span className="text-muted">{split.cashPence > 0 ? t_.splitPercent(split.cardPercent, split.cashPercent) : t_.allCard}</span>
      </div>
      <SplitBar firstPercent={split.cashPence > 0 ? split.cardPercent : 100} />
      <div className="flex flex-wrap justify-between gap-x-3 gap-y-1 text-caption text-muted">
        <span>{t_.cardAmount(fmt.money(split.cardPence))}</span>
        {split.cashPence > 0 ? <span>{cashText && stage === "during" && plan ? `${t_.cashAmount(fmt.money(split.cashPence))} · ${v.cashLeft(cashText)}` : t_.cashAmount(fmt.money(split.cashPence))}</span> : null}
      </div>
    </Card>
  ) : null;

  const costRows = costs.map((c) => {
    const look = costLook(c.name);
    const end = c.booked ? (
      c.transactionId ? (
        <Link href={`/expenses/${c.transactionId}/edit`} className={`font-semibold text-accent-fg ${focusRing}`}>
          {v.paidInExpenses}
        </Link>
      ) : (
        v.paid
      )
    ) : undefined;
    return (
      <li key={c.id}>
        <PlanRow icon={<IconCircle icon={look.icon} tone={look.tone} />} title={c.name} amount={fmt.moneyWhole(price(c))} detail={c.booked ? t_.booked : t_.estimate} detailEnd={end} />
      </li>
    );
  });
  const addCostRow = (
    <button type="button" onClick={onAddCost} className={`flex min-h-icon-button w-full items-center gap-1.5 border-t border-border-line text-label font-semibold text-accent-fg ${focusRing}`}>
      <Icon name="plus" size="sm" />
      {t_.addCost}
    </button>
  );

  const planCard =
    plan && trip.budgetPence !== null && stage !== "after" && !over ? (
      <Card labelledBy={ids.plan} padding="sides" layout="pt-3 pb-1.5">
        <div className="flex items-center justify-between">
          <h2 id={ids.plan} className="text-heading font-semibold">
            {t_.planTitle}
          </h2>
          <span className="text-caption text-muted">{stage === "during" ? v.allIn(fmt.moneyWhole(trip.budgetPence)) : fmt.moneyWhole(trip.budgetPence)}</span>
        </div>
        <ul className="divide-y divide-border-line">
          {costRows}
          <li>
            <PlanRow
              icon={<IconCircle icon="wallet" tone="brand" />}
              title={t_.spendingMoney}
              amount={fmt.moneyWhole(plan.spendingPence)}
              detail={stage === "during" ? v.spentSoFarLine(fmt.money(spentPence)) : t_.days(plan.days)}
              detailEnd={t_.aDay(stage === "during" ? fmt.money(plan.perDayPence) : fmt.moneyTrim(plan.perDayPence))}
            />
          </li>
        </ul>
        {addCostRow}
      </Card>
    ) : stage !== "after" && plan === null && costs.length > 0 ? (
      <Card labelledBy={ids.plan} padding="sides" layout="pt-3 pb-1.5">
        <div className="flex items-center justify-between">
          <h2 id={ids.plan} className="text-heading font-semibold">
            {t_.planTitle}
          </h2>
          <span className="text-caption text-muted">{fmt.moneyWhole(known)}</span>
        </div>
        <ul className="divide-y divide-border-line">{costRows}</ul>
        {addCostRow}
      </Card>
    ) : null;

  // What the plan gave spending money: the budget less the costs as planned (H4-4: £3,230 − £700 − £600).
  const plannedSpending = Math.max(0, (trip.budgetPence ?? 0) - costs.reduce((sum, c) => sum + c.plannedPence, 0));
  const vsCard =
    stage === "after" && plan ? (
      <Card labelledBy={ids.vs} padding="sides" layout="pt-1.5 pb-1.5">
        <div className="flex items-center justify-between pt-2.5 pb-1">
          <h2 id={ids.vs} className="text-heading font-semibold">
            {v.planVsSpent}
          </h2>
          <span className="text-caption text-muted">{t_.aDay(fmt.money(perDay))}</span>
        </div>
        <ul className="divide-y divide-border-line">
          {costs.map((c) => {
            const look = costLook(c.name);
            const actual = price(c);
            return (
              <li key={c.id}>
                <PlanRow
                  icon={<IconCircle icon={look.icon} tone={look.tone} />}
                  title={c.name}
                  amount={fmt.moneyTrim(actual)}
                  detail={v.planned(fmt.moneyTrim(c.plannedPence))}
                  detailEnd={<Versus planned={c.plannedPence} actual={actual} />}
                  bar={{
                    valuePercent: c.plannedPence > 0 ? (actual / c.plannedPence) * 100 : 100,
                    size: "row",
                    ...(actual > c.plannedPence ? { tone: "over" as const } : { colour: look.tone === "sky" ? 1 : look.tone }),
                  }}
                />
              </li>
            );
          })}
          <li>
            <PlanRow
              icon={<IconCircle icon="wallet" tone="brand" />}
              title={t_.spendingMoney}
              amount={fmt.moneyTrim(spentPence)}
              detail={v.planned(fmt.moneyTrim(plannedSpending))}
              detailEnd={<Versus planned={plannedSpending} actual={spentPence} />}
              bar={{ valuePercent: plannedSpending > 0 ? (spentPence / plannedSpending) * 100 : 100, size: "row", ...(spentPence > plannedSpending ? { tone: "over" as const } : {}) }}
            />
          </li>
        </ul>
      </Card>
    ) : null;

  const takeOut = { label: v.takeOutCash, href: `/expenses/cash/new?trip=${trip.id}` };
  // The cash card beside the trip's money on a trip with a budget (H3-5).
  const cashCard = <MiniCard icon="banknote" tone={2} label={v.cash} amount={fmt.money(cashHome)} line={v.cashLeft(cashText ?? fmt.money(0))} action={takeOut} />;
  // While away with a budget: the trip's money and cash (H3-5), or with nothing spent, the empty card (H3-19).
  const money =
    stage === "during" && !plan ? (
      // Without a budget, one Cash row under the top card (H3-5n, R140).
      <BalanceCard icon="banknote" tone={2} amount={fmt.money(cashHome)} line={v.cashLeftRow(cashText ?? fmt.money(0))} action={takeOut} />
    ) : stage !== "during" || !plan || over ? null : !anySpent ? (
      <Card>
        <EmptyState
          icon="plane"
          title={v.nothingSpentTitle}
          body={v.nothingSpentBody(fmt.dayMonth(trip.startDate), fmt.dayMonth(trip.endDate))}
          action={{ label: v.addExpense, href: `/expenses/new?trip=${trip.id}&returnTo=/expenses/trips/${trip.id}` }}
        >
          {null}
        </EmptyState>
        <div className="-mt-4 flex justify-center pb-1">
          <Button size="card" variant="text" href={`/expenses/cash/new?trip=${trip.id}`}>
            {v.takeOutCash}
          </Button>
        </div>
      </Card>
    ) : pot ? (
      <div className="grid grid-cols-2 gap-2.5">
        <MiniCard icon="wallet" tone="brand" label={v.tripMoney} amount={fmt.money(Math.max(0, pot.balancePence - cashHome))} line={v.forCard} />
        {cashCard}
      </div>
    ) : null;

  return (
    <div className="flex flex-col gap-4">
      {changed}
      {top}
      {stage === "after" ? cashCards : null}
      {stage === "before" && plan === null ? (
        <Card layout="flex flex-col items-start gap-2">
          <IconCircle icon="savings" tone="brand" />
          <h2 className="mt-1 text-heading font-semibold">{t_.saveForIt}</h2>
          <p className="text-label text-muted">{t_.saveForItBody}</p>
          <Button size="card" variant="tonal" href={`${editHref}?budget=1`} className="mt-1">
            {t_.setBudget}
          </Button>
        </Card>
      ) : null}
      {money}
      {before.length > 0 ? (
        // Paid before the trip (H4-15): what was ticked on H4-11, each in Expenses, and Add another.
        <Card labelledBy={ids.before} layout="flex flex-col px-4 pt-3 pb-1.5">
          <div className="flex items-center justify-between gap-3">
            <h2 id={ids.before} className="text-heading font-semibold">
              {pb.title}
            </h2>
            <span className="text-caption text-muted tabular-nums">{fmt.money(beforePence)}</span>
          </div>
          <ul className="divide-y divide-border-line">
            {before.map((t) => (
              <li key={t.id} className="flex items-start gap-3 py-3">
                <IconCircle icon={categoryIcon({ icon: t.categoryIcon ?? null, kind: t.categoryKind, name: t.categoryName })} tone="brand" />
                <div className="min-w-0 flex-1">
                  <div className="flex justify-between gap-2">
                    <span className="truncate text-row font-medium">{t.name}</span>
                    <span className="shrink-0 text-row font-semibold tabular-nums">{fmt.money(t.amountPence)}</span>
                  </div>
                  <div className="mt-0.5 flex justify-between gap-2 text-caption text-muted">
                    <span className="truncate">{t.note || t.categoryName}</span>
                    <Link href={`/expenses/trips/${trip.id}?view=expenses`} className={`shrink-0 font-semibold text-accent-fg ${focusRing}`}>
                      {v.paidInExpenses}
                    </Link>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <Link
            href={`/expenses/trips/${trip.id}/before`}
            className={`flex min-h-icon-button items-center gap-1.5 border-t border-border-line text-label font-semibold text-accent-fg ${focusRing}`}
          >
            <Icon name="plus" size="sm" />
            {pb.addAnother}
          </Link>
        </Card>
      ) : null}
      {stage === "after" ? (
        vsSecond ? (
          <>
            {vsCard}
            {chart}
            {paid}
          </>
        ) : (
          <>
            {chart}
            {paid}
            {vsCard}
          </>
        )
      ) : (
        <>
          {planCard}
          {stops}
          {chart}
          {paid}
        </>
      )}
    </div>
  );
}

function Versus({ planned, actual }: { planned: number; actual: number }) {
  const { m, fmt } = useI18n();
  const v = m.tripView;
  if (actual === planned) return <>{v.onPlan}</>;
  return <>{actual < planned ? v.under(fmt.moneyTrim(planned - actual)) : v.over(fmt.moneyTrim(actual - planned))}</>;
}

/** Coming up, with a budget (H2-2, H2-3): what's in the pot, on track or behind, and what to set aside a month. */
function SavingCard({ trip, today, pot }: { trip: Trip; today: IsoDate; pot: { balancePence: number; openingPence: number } | null }) {
  const { m, fmt } = useI18n();
  const v = m.tripView;
  const budget = trip.budgetPence ?? 0;
  const saved = Math.max(0, pot?.balancePence ?? 0);
  const status = tripSavingPace({ savedPence: saved, budgetPence: budget, openingPence: pot?.openingPence ?? 0, setOn: trip.budgetSetOn, start: trip.startDate, today });
  const toGo = Math.max(0, budget - saved);
  const monthly = monthlyToSave(toGo, today, trip.startDate);
  const setAside = trip.fundId ? `/expenses/new?entry=saving&fund=${trip.fundId}&returnTo=/expenses/trips/${trip.id}` : undefined;
  const line =
    status === "behind" ? v.toGo(fmt.moneyWhole(toGo), monthsToSave(today, trip.startDate), fmt.moneyWhole(monthly)) : v.setAsideMonth(fmt.moneyWhole(monthly), fmt.dayMonth(trip.startDate));
  return (
    <Card layout="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <span className="flex flex-col">
          <span className="text-caption text-muted">{v.savedForTrip}</span>
          <Money pence={saved} size="card" />
        </span>
        {status === "behind" ? (
          <Chip size="tap" tone="warning">
            {v.behind}
          </Chip>
        ) : (
          <Chip size="tap" tone="positive">
            <Icon name="check" size="xs" />
            {m.trips.onTrack}
          </Chip>
        )}
      </div>
      <ProgressBar valuePercent={budget > 0 ? (saved / budget) * 100 : 0} size="summary" tone={status === "behind" ? "fast" : "default"} />
      <p className="-mt-1 text-caption text-muted">{v.savedOfPct(fmt.moneyWhole(saved), fmt.moneyWhole(budget), percentOf(saved, budget))}</p>
      {toGo > 0 ? (
        <Row action={setAside ? <TextAction label={v.setAside} href={setAside} /> : undefined}>
          <Emphasis text={line.text} bold={line.bold} />
        </Row>
      ) : null}
      {status === "behind" ? <p className="text-caption text-muted">{v.lowerBudget(fmt.dayMonth(trip.startDate))}</p> : null}
    </Card>
  );
}

/** Away, with a budget (H3-5, H3-6, H3-9, H3-19): the spending money left, on track or fast, a day, and Add a cost. */
function PotCard({ plan, spentPence, daysSoFar, today, onAddCost }: { plan: TripPlan; spentPence: number; daysSoFar: number; today: IsoDate; onAddCost: () => void }) {
  const { m, fmt } = useI18n();
  const v = m.tripView;
  const fast = pace(plan, spentPence) === "spending_fast";
  const line = v.perDayLeft(fmt.money(plan.perDayPence), plan.daysLeft);
  const runOut = fast ? runOutDate({ leftPence: plan.leftPence, spentPence, daysSoFar, today }) : null;
  return (
    <SummaryCard
      label={m.trips.spendingLeft}
      amountPence={plan.leftPence}
      status={
        fast ? (
          <Chip size="tap" tone="warning">
            {m.ui.status.spending_fast}
          </Chip>
        ) : (
          <Chip size="tap" tone="positive">
            <Icon name="check" size="xs" />
            {m.trips.onTrack}
          </Chip>
        )
      }
    >
      <ProgressBar valuePercent={plan.spendingPence > 0 ? (spentPence / plan.spendingPence) * 100 : 0} size="summary" tone={fast ? "fast" : "default"} />
      <p className="-mt-1 text-caption text-muted">
        {fast
          ? v.spentOfPct(fmt.moneyTrim(spentPence), fmt.moneyWhole(plan.spendingPence), percentOf(spentPence, plan.spendingPence))
          : v.spentOf(fmt.moneyTrim(spentPence), fmt.moneyWhole(plan.spendingPence))}
      </p>
      <Row action={fast ? undefined : <TextAction label={m.trips.addCost} onClick={onAddCost} />}>
        <Emphasis text={line.text} bold={line.bold} />
      </Row>
      {runOut ? <p className="-mt-1 text-label text-muted">{v.runOutAround(fmt.dayMonth(runOut))}</p> : null}
    </SummaryCard>
  );
}

/** Over the budget: while away, the trip's money has run out and Add money tops it up (H3-10); once ended, how far over (H4-4). */
function OverCard({
  plan,
  spentPence,
  ended = false,
  budgetPence = 0,
  onTopUp,
  children,
}: {
  plan: TripPlan;
  spentPence: number;
  ended?: boolean;
  budgetPence?: number;
  onTopUp?: () => void;
  /** Ended: what happened to the cash (quiet rows). */
  children?: ReactNode;
}) {
  const { m, fmt } = useI18n();
  const v = m.tripView;
  const overBy = -(ended ? plan.leftoverPence : plan.leftPence);
  const total = spentPence + plan.knownPence;
  return (
    <SummaryCard
      label={v.overTheBudgetBy}
      amountPence={overBy}
      status={
        <Chip size="tap" tone="danger">
          {m.trips.overBudget}
        </Chip>
      }
    >
      <ProgressBar valuePercent={100} size="summary" tone="over" />
      {ended ? (
        <>
          <p className="-mt-1 text-caption text-muted">{v.spentOfPct(fmt.moneyTrim(total), fmt.moneyWhole(budgetPence), percentOf(total, budgetPence))}</p>
          <p className="border-t border-border-line pt-3 text-label text-muted">{v.extraFromMonthly}</p>
          {children}
        </>
      ) : (
        <>
          <Tip tone="danger">{v.moneyRanOut}</Tip>
          {onTopUp ? (
            <Row action={<TextAction label={v.addMoney} onClick={onTopUp} />}>
              <span className="text-muted">{v.topUp}</span>
            </Row>
          ) : null}
        </>
      )}
    </SummaryCard>
  );
}

/**
 * Ended (H4-1, H4-3, H4-5): what was spent all in, then the costs (no budget) or a day, against the other
 * trips; `children` are the leftover's green lines (H4-3) or quiet rows (H4-5b).
 */
export function TripSpentCard({
  spentPence,
  spendingPence,
  days,
  costs,
  othersAveragePence,
  children,
}: {
  /** All in: the costs and the spending. */
  spentPence: number;
  /** The spending alone, for the comparison with the other trips (their £92 a day is spending too). */
  spendingPence: number;
  days: number;
  costs: TripCostView[];
  othersAveragePence: number | null;
  children?: ReactNode;
}) {
  const { m, fmt } = useI18n();
  const t_ = m.trips;
  const v = m.tripView;
  const perDay = Math.round(spentPence / Math.max(1, days));
  const compare = othersAveragePence !== null ? comparePerDay(Math.round(spendingPence / Math.max(1, days)), othersAveragePence) : null;
  const known = costs.reduce((sum, c) => sum + price(c), 0);
  const line =
    costs.length > 0 ? [...costs.map((c) => `${c.name} ${fmt.moneyTrim(price(c))}`), `${v.spending} ${fmt.moneyTrim(spentPence - known)}`].join(" · ") : t_.aDay(fmt.money(perDay));
  return (
    <Card layout="flex flex-col gap-3">
      <div className="flex flex-col">
        <span className="text-caption text-muted">{t_.youSpent}</span>
        <Money pence={spentPence} size="card" />
      </div>
      <p className="-mt-1 text-label">{line}</p>
      {compare ? (
        <Row
          action={
            compare.direction === "same" ? (
              <Chip size="tap" tone="neutral">
                {t_.sameADay}
              </Chip>
            ) : compare.direction === "less" ? (
              <Chip size="tap" tone="positive">
                <Icon name="check" size="xs" />
                {t_.lessADay(fmt.moneyWhole(compare.diffPence))}
              </Chip>
            ) : (
              <Chip size="tap" tone="warning">
                {t_.moreADay(fmt.moneyWhole(compare.diffPence))}
              </Chip>
            )
          }
        >
          <span className="text-muted">{t_.otherTrips(fmt.moneyWhole(othersAveragePence ?? 0))}</span>
        </Row>
      ) : null}
      {children}
    </Card>
  );
}
