"use client";

import Link from "next/link";
import { useId, type ReactNode } from "react";
import { useI18n } from "@/i18n/client";
import { BalanceCard, Button, Card, EmptyState, Icon, IconCircle, MiniCard, PlanRow, SplitBar, SplitSwatch, focusRing } from "@/components/ds";
import { chartBuckets, paidSplit, summariseTrip, type IsoDate, type TripPlan } from "@/lib/calc";
import { formatLocal } from "@/lib/cashCurrency";
import type { Trip, TripCash, TripCostView, TripTxn } from "@/lib/data/trips";
import { categoryIcon } from "./categoryIcon";
import { TripDayChart } from "./TripDayChart";
import { costLook } from "./tripLooks";
import { costPrice, type TripSummaryView } from "./tripSummaryLogic";

/** The cards under the top one on a trip's Summary. */

/** The cash in hand in its own currencies ("NT$4,215 · ¥3,000"), or null with none. */
function useCashText(cash: TripCash[]): string | null {
  const { locale } = useI18n();
  return cash.length > 0 ? cash.map((c) => formatLocal(c.leftLocal, c.currency, locale)).join(" · ") : null;
}

/** Coming up with no budget (H2-1): the offer to save for it. */
export function SaveForItCard({ tripId }: { tripId: string }) {
  const { m } = useI18n();
  return (
    <Card layout="flex flex-col items-start gap-2">
      <IconCircle icon="savings" tone="brand" />
      <h2 className="mt-1 text-heading font-semibold">{m.trips.saveForIt}</h2>
      <p className="text-label text-muted">{m.trips.saveForItBody}</p>
      <Button size="card" variant="tonal" href={`/expenses/trips/${tripId}/edit?budget=1`} className="mt-1">
        {m.trips.setBudget}
      </Button>
    </Card>
  );
}

/** While away: the trip's money and cash (H3-5), the empty card with nothing spent (H3-19), or one Cash row with no budget (H3-5n, R140). */
export function TripMoneyCards({ trip, view, cash, pot, anySpent }: { trip: Trip; view: TripSummaryView; cash: TripCash[]; pot: { balancePence: number } | null; anySpent: boolean }) {
  const { m, fmt } = useI18n();
  const v = m.tripView;
  const cashText = useCashText(cash) ?? fmt.money(0);
  const takeOut = { label: v.takeOutCash, href: `/expenses/cash/new?trip=${trip.id}` };
  const { cashHomePence } = view;
  if (view.stage !== "during" || view.over) return null;
  if (!view.plan) return <BalanceCard icon="banknote" tone={2} amount={fmt.money(cashHomePence)} line={v.cashLeftRow(cashText)} action={takeOut} />;
  if (!anySpent) return <NothingSpentCard trip={trip} takeOut={takeOut} />;
  if (!pot) return null;
  return (
    <div className="grid grid-cols-2 gap-2.5">
      <MiniCard icon="wallet" tone="brand" label={v.tripMoney} amount={fmt.money(Math.max(0, pot.balancePence - cashHomePence))} line={v.forCard} />
      <MiniCard icon="banknote" tone={2} label={v.cash} amount={fmt.money(cashHomePence)} line={v.cashLeft(cashText)} action={takeOut} />
    </div>
  );
}

function NothingSpentCard({ trip, takeOut }: { trip: Trip; takeOut: { label: string; href: string } }) {
  const { m, fmt } = useI18n();
  const v = m.tripView;
  return (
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
        <Button size="card" variant="text" href={takeOut.href}>
          {takeOut.label}
        </Button>
      </div>
    </Card>
  );
}

/** Paid before the trip (H4-15): what was ticked on H4-11, each in Expenses, and Add another. */
export function PaidBeforeCard({ tripId, view }: { tripId: string; view: TripSummaryView }) {
  const { m, fmt } = useI18n();
  const id = useId();
  if (view.before.length === 0) return null;
  return (
    <Card labelledBy={id} layout="flex flex-col px-4 pt-3 pb-1.5">
      <div className="flex items-center justify-between gap-3">
        <h2 id={id} className="text-heading font-semibold">
          {m.paidBefore.title}
        </h2>
        <span className="text-caption text-muted tabular-nums">{fmt.money(view.beforePence)}</span>
      </div>
      <ul className="divide-y divide-border-line">
        {view.before.map((t) => (
          <li key={t.id} className="flex items-start gap-3 py-3">
            <IconCircle icon={categoryIcon({ icon: t.categoryIcon ?? null, kind: t.categoryKind, name: t.categoryName })} tone="brand" />
            <div className="min-w-0 flex-1">
              <div className="flex justify-between gap-2">
                <span className="truncate text-row font-medium">{t.name}</span>
                <span className="shrink-0 text-row font-semibold tabular-nums">{fmt.money(t.amountPence)}</span>
              </div>
              <div className="mt-0.5 flex justify-between gap-2 text-caption text-muted">
                <span className="truncate">{t.note || t.categoryName}</span>
                <Link href={`/expenses/trips/${tripId}?view=expenses`} className={`shrink-0 font-semibold text-accent-fg ${focusRing}`}>
                  {m.tripView.paidInExpenses}
                </Link>
              </div>
            </div>
          </li>
        ))}
      </ul>
      <Link
        href={`/expenses/trips/${tripId}/before`}
        className={`flex min-h-icon-button items-center gap-1.5 border-t border-border-line text-label font-semibold text-accent-fg ${focusRing}`}
      >
        <Icon name="plus" size="sm" />
        {m.paidBefore.addAnother}
      </Link>
    </Card>
  );
}

/** Coming up and away (H2-2, H3-5): the budget, or with none the costs alone; each cost, the spending money, and Add a cost. */
export function TripPlanCard({ trip, costs, view, onAddCost }: { trip: Trip; costs: TripCostView[]; view: TripSummaryView; onAddCost: () => void }) {
  const { m, fmt } = useI18n();
  const id = useId();
  const { plan } = view;
  if (view.stage === "after" || view.over || (!plan && costs.length === 0)) return null;
  const amount = fmt.moneyWhole(plan ? (trip.budgetPence ?? 0) : view.knownPence);
  return (
    <Card labelledBy={id} padding="sides" layout="pt-3 pb-1.5">
      <div className="flex items-center justify-between">
        <h2 id={id} className="text-heading font-semibold">
          {m.trips.planTitle}
        </h2>
        <span className="text-caption text-muted">{plan && view.stage === "during" ? m.tripView.allIn(amount) : amount}</span>
      </div>
      <ul className="divide-y divide-border-line">
        {costs.map((c) => (
          <li key={c.id}>
            <CostRow cost={c} />
          </li>
        ))}
        {plan ? (
          <li>
            <SpendingMoneyRow plan={plan} view={view} />
          </li>
        ) : null}
      </ul>
      <button type="button" onClick={onAddCost} className={`flex min-h-icon-button w-full items-center gap-1.5 border-t border-border-line text-label font-semibold text-accent-fg ${focusRing}`}>
        <Icon name="plus" size="sm" />
        {m.trips.addCost}
      </button>
    </Card>
  );
}

function CostRow({ cost }: { cost: TripCostView }) {
  const { m, fmt } = useI18n();
  const look = costLook(cost.name);
  return (
    <PlanRow
      icon={<IconCircle icon={look.icon} tone={look.tone} />}
      title={cost.name}
      amount={fmt.moneyWhole(costPrice(cost))}
      detail={cost.booked ? m.trips.booked : m.trips.estimate}
      detailEnd={cost.booked ? <PaidMark transactionId={cost.transactionId} /> : undefined}
    />
  );
}

/** A booked cost is paid; one paid by an expense opens it (FX3, R134). */
function PaidMark({ transactionId }: { transactionId: TripCostView["transactionId"] }) {
  const { m } = useI18n();
  if (!transactionId) return <>{m.tripView.paid}</>;
  return (
    <Link href={`/expenses/${transactionId}/edit`} className={`font-semibold text-accent-fg ${focusRing}`}>
      {m.tripView.paidInExpenses}
    </Link>
  );
}

function SpendingMoneyRow({ plan, view }: { plan: TripPlan; view: TripSummaryView }) {
  const { m, fmt } = useI18n();
  const away = view.stage === "during";
  return (
    <PlanRow
      icon={<IconCircle icon="wallet" tone="brand" />}
      title={m.trips.spendingMoney}
      amount={fmt.moneyWhole(plan.spendingPence)}
      detail={away ? m.tripView.spentSoFarLine(fmt.money(view.spentPence)) : m.trips.days(plan.days)}
      detailEnd={m.trips.aDay(away ? fmt.money(plan.perDayPence) : fmt.moneyTrim(plan.perDayPence))}
    />
  );
}

/** Ended with a budget (H4-2, H4-4): each cost and the spending money, as planned and as spent. */
export function PlanVsSpentCard({ costs, view }: { costs: TripCostView[]; view: TripSummaryView }) {
  const { m, fmt } = useI18n();
  const id = useId();
  if (view.stage !== "after" || !view.plan) return null;
  return (
    <Card labelledBy={id} padding="sides" layout="pt-1.5 pb-1.5">
      <div className="flex items-center justify-between pt-2.5 pb-1">
        <h2 id={id} className="text-heading font-semibold">
          {m.tripView.planVsSpent}
        </h2>
        <span className="text-caption text-muted">{m.trips.aDay(fmt.money(view.perDayPence))}</span>
      </div>
      <ul className="divide-y divide-border-line">
        {costs.map((c) => {
          const look = costLook(c.name);
          return (
            <li key={c.id}>
              <VersusRow
                icon={<IconCircle icon={look.icon} tone={look.tone} />}
                title={c.name}
                planned={c.plannedPence}
                actual={costPrice(c)}
                bar={{ colour: look.tone === "sky" ? 1 : look.tone }}
              />
            </li>
          );
        })}
        <li>
          <VersusRow icon={<IconCircle icon="wallet" tone="brand" />} title={m.trips.spendingMoney} planned={view.plannedSpendingPence} actual={view.spentPence} />
        </li>
      </ul>
    </Card>
  );
}

type Bar = NonNullable<Parameters<typeof PlanRow>[0]["bar"]>;

/** One line of Plan vs spent; `bar` colours it while it is within its plan. */
function VersusRow({ icon, title, planned, actual, bar = {} }: { icon: ReactNode; title: string; planned: number; actual: number; bar?: Pick<Bar, "colour"> }) {
  const { m, fmt } = useI18n();
  return (
    <PlanRow
      icon={icon}
      title={title}
      amount={fmt.moneyTrim(actual)}
      detail={m.tripView.planned(fmt.moneyTrim(planned))}
      detailEnd={<Versus planned={planned} actual={actual} />}
      bar={{ valuePercent: planned > 0 ? (actual / planned) * 100 : 100, size: "row", ...(actual > planned ? { tone: "over" as const } : bar) }}
    />
  );
}

function Versus({ planned, actual }: { planned: number; actual: number }) {
  const { m, fmt } = useI18n();
  const v = m.tripView;
  if (actual === planned) return <>{v.onPlan}</>;
  return <>{actual < planned ? v.under(fmt.moneyTrim(planned - actual)) : v.over(fmt.moneyTrim(actual - planned))}</>;
}

/** Each day, week or month of the trip, once it has started and something is spent. */
export function TripChartCard({ trip, txns, today, view }: { trip: Trip; txns: TripTxn[]; today: IsoDate; view: TripSummaryView }) {
  const { m, fmt } = useI18n();
  const id = useId();
  if (view.stage === "before" || txns.length === 0) return null;
  const titles = { day: m.trips.chartDay, week: m.trips.chartWeek, month: m.trips.chartMonth };
  return (
    <Card labelledBy={id} layout="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id={id} className="text-heading font-semibold">
          {titles[chartBuckets(trip.startDate, trip.endDate)]}
        </h2>
        <span className="text-caption text-muted">{m.trips.averageADay(fmt.money(view.perDayPence))}</span>
      </div>
      <TripDayChart
        start={trip.startDate}
        end={trip.endDate}
        days={summariseTrip(txns, { start: trip.startDate, end: trip.endDate }).days}
        today={today}
        expensesHref={`/expenses/trips/${trip.id}?view=expenses`}
      />
    </Card>
  );
}

/** How you paid: card against cash, and away with a budget the cash still in hand (R140). */
export function HowPaidCard({ txns, cash, view }: { txns: TripTxn[]; cash: TripCash[]; view: TripSummaryView }) {
  const { m, fmt } = useI18n();
  const id = useId();
  const cashText = useCashText(cash);
  if (txns.length === 0) return null;
  const split = paidSplit(txns);
  const paidCash = split.cashPence > 0;
  const showLeft = cashText !== null && view.stage === "during" && view.plan !== null;
  const cashAmount = m.trips.cashAmount(fmt.money(split.cashPence));
  return (
    <Card labelledBy={id} layout="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3 text-label">
        <h2 id={id} className="font-semibold">
          {m.trips.howPaid}
        </h2>
        <span className="text-muted">{paidCash ? m.trips.splitPercent(split.cardPercent, split.cashPercent) : m.trips.allCard}</span>
      </div>
      <SplitBar firstPercent={paidCash ? split.cardPercent : 100} />
      <div className="flex flex-wrap justify-between gap-x-3 gap-y-1 text-caption text-muted">
        <span className="inline-flex items-center gap-1.5">
          {paidCash ? <SplitSwatch part={1} /> : null}
          {m.trips.cardAmount(fmt.money(split.cardPence))}
        </span>
        {paidCash ? (
          <span className="inline-flex items-center gap-1.5">
            <SplitSwatch part={2} />
            {showLeft ? `${cashAmount} · ${m.tripView.cashLeft(cashText)}` : cashAmount}
          </span>
        ) : null}
      </div>
    </Card>
  );
}
