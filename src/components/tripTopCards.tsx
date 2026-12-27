"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useI18n } from "@/i18n/client";
import { Card, Chip, Emphasis, Icon, Money, ProgressBar, SummaryCard, Tip, focusRing } from "@/components/ds";
import { comparePerDay, monthlyToSave, monthsToSave, runOutDate, tripPace, tripSavingPace, type IsoDate, type TripPlan } from "@/lib/calc";
import type { Trip, TripCostView } from "@/lib/data/trips";
import { percentOf } from "./tripLooks";
import { costPrice, type TripSummaryView } from "./tripSummaryLogic";

/** The card at the top of a trip's Summary, one for each stage, with and without a budget. */

type TopCardProps = {
  trip: Trip;
  today: IsoDate;
  costs: TripCostView[];
  view: TripSummaryView;
  pot: { balancePence: number; openingPence: number } | null;
  othersAveragePence: number | null;
  onAddCost: () => void;
  onTopUp?: () => void;
  ending?: ReactNode;
  endedRows?: ReactNode;
};

export function TripTopCard(props: TopCardProps) {
  if (props.view.stage === "before") return <ComingUpCard {...props} />;
  return props.view.stage === "during" ? <AwayCard {...props} /> : <EndedCard {...props} />;
}

function ComingUpCard({ trip, today, view, pot, onAddCost }: TopCardProps) {
  const { m, fmt } = useI18n();
  if (view.plan) return <SavingCard trip={trip} today={today} pot={pot} />;
  return (
    <SpentSoFarCard id={trip.id} view={view} line={<p className="-mt-1 text-caption text-muted">{m.tripView.addedFrom(fmt.dayMonth(trip.startDate))}</p>}>
      <Row action={<TextAction label={m.trips.addCost} onClick={onAddCost} />}>{m.tripView.paidFlightsAlready}</Row>
    </SpentSoFarCard>
  );
}

function AwayCard({ trip, today, view, othersAveragePence, onAddCost, onTopUp }: TopCardProps) {
  const { m, fmt } = useI18n();
  const { plan, spentPence } = view;
  if (plan && view.over) return <OverCard id={trip.id} plan={plan} spentPence={spentPence} onTopUp={trip.fundId ? onTopUp : undefined} />;
  if (plan) return <PotCard id={trip.id} plan={plan} spentPence={spentPence} daysSoFar={view.daysSoFar} today={today} onAddCost={onAddCost} />;
  return (
    <SpentSoFarCard id={trip.id} view={view} line={<p className="-mt-1 text-label">{m.trips.aDayToday(fmt.money(view.perDayPence), fmt.money(view.todayPence))}</p>}>
      <Row action={<TextAction label={m.trips.setBudget} href={`/expenses/trips/${trip.id}/edit?budget=1`} />}>
        <span className="text-muted">{othersAveragePence !== null ? m.trips.otherTrips(fmt.moneyWhole(othersAveragePence)) : null}</span>
      </Row>
    </SpentSoFarCard>
  );
}

function EndedCard({ trip, costs, view, othersAveragePence, ending, endedRows }: TopCardProps) {
  const { plan, spentPence } = view;
  if (plan && view.over)
    return (
      <OverCard id={trip.id} plan={plan} spentPence={spentPence} ended budgetPence={trip.budgetPence ?? 0}>
        {endedRows}
      </OverCard>
    );
  if (plan && ending) return ending;
  // With a budget, the costs and the other trips are left out: Plan vs spent has them.
  const compared = plan ? { days: plan.days, costs: [], othersAveragePence: null } : { days: view.tripDays, costs, othersAveragePence };
  return (
    <TripSpentCard spentPence={spentPence + view.knownPence} spendingPence={spentPence} {...compared}>
      {endedRows}
    </TripSpentCard>
  );
}

/** No budget, before or during the trip (H2-1, H3-5n): what's spent, and under it what was paid before (H4-15). */
function SpentSoFarCard({ id, view, line, children }: { id: string; view: TripSummaryView; line: ReactNode; children: ReactNode }) {
  const { m, fmt } = useI18n();
  return (
    <Card layout="flex flex-col gap-3">
      <div className="flex flex-col">
        <span className="text-caption text-muted">{m.trips.spentSoFar}</span>
        <Money pence={view.spentPence} size="card" remember={`trip-so-far:${id}`} />
        {view.before.length > 0 ? (
          <span className="mt-0.5 text-caption text-muted">{m.paidBefore.paidLine(fmt.money(view.beforePence), fmt.money(view.spentPence + view.beforePence))}</span>
        ) : null}
      </div>
      {line}
      {children}
    </Card>
  );
}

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
          <Money pence={saved} size="card" remember={`trip-saved:${trip.id}`} />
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
      <ProgressBar valuePercent={budget > 0 ? (saved / budget) * 100 : 0} size="summary" tone={status === "behind" ? "fast" : "default"} remember={`trip-saved:${trip.id}`} />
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
function PotCard({ id, plan, spentPence, daysSoFar, today, onAddCost }: { id: string; plan: TripPlan; spentPence: number; daysSoFar: number; today: IsoDate; onAddCost: () => void }) {
  const { m, fmt } = useI18n();
  const v = m.tripView;
  const fast = tripPace({ potPence: plan.spendingPence, spentPence, dayIndex: plan.dayIndex, days: plan.days }) === "spending_fast";
  const line = v.perDayLeft(fmt.money(plan.perDayPence), plan.daysLeft);
  const runOut = fast ? runOutDate({ leftPence: plan.leftPence, spentPence, daysSoFar, today }) : null;
  return (
    <SummaryCard
      label={m.trips.spendingLeft}
      amountPence={plan.leftPence}
      remember={`trip-left:${id}`}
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
      <ProgressBar valuePercent={plan.spendingPence > 0 ? (spentPence / plan.spendingPence) * 100 : 0} size="summary" tone={fast ? "fast" : "default"} remember={`trip-spent:${id}`} />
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
  id,
  plan,
  spentPence,
  ended = false,
  budgetPence = 0,
  onTopUp,
  children,
}: {
  id: string;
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
      remember={`trip-over:${id}`}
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
  const known = costs.reduce((sum, c) => sum + costPrice(c), 0);
  const line =
    costs.length > 0 ? [...costs.map((c) => `${c.name} ${fmt.moneyTrim(costPrice(c))}`), `${v.spending} ${fmt.moneyTrim(spentPence - known)}`].join(" · ") : t_.aDay(fmt.money(perDay));
  return (
    <Card layout="flex flex-col gap-3">
      <div className="flex flex-col">
        <span className="text-caption text-muted">{t_.youSpent}</span>
        <Money pence={spentPence} size="card" />
      </div>
      <p className="-mt-1 text-label">{line}</p>
      {compare ? (
        <Row action={<CompareChip {...compare} />}>
          <span className="text-muted">{t_.otherTrips(fmt.moneyWhole(othersAveragePence ?? 0))}</span>
        </Row>
      ) : null}
      {children}
    </Card>
  );
}

/** Against the other trips' spending a day: the same, less or more. */
function CompareChip({ direction, diffPence }: ReturnType<typeof comparePerDay>) {
  const { m, fmt } = useI18n();
  if (direction === "same")
    return (
      <Chip size="tap" tone="neutral">
        {m.trips.sameADay}
      </Chip>
    );
  if (direction === "less")
    return (
      <Chip size="tap" tone="positive">
        <Icon name="check" size="xs" />
        {m.trips.lessADay(fmt.moneyWhole(diffPence))}
      </Chip>
    );
  return (
    <Chip size="tap" tone="warning">
      {m.trips.moreADay(fmt.moneyWhole(diffPence))}
    </Chip>
  );
}
