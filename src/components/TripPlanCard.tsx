"use client";

import { useI18n } from "@/i18n/client";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { Badge, Button, Card, IconButton, Money, Notice, ProgressBar, Select } from "@/components/ui";
import { fundProgressPercent, monthlyToSave, tripPace, tripPlan, type IsoDate } from "@/lib/calc";
import type { Trip, TripCostView } from "@/lib/data/trips";
import type { TripCostInput } from "@/lib/validation/trip";
import { TripCostSheet } from "./TripPlanParts";

type Change = { error?: string };

type TripPlanCardProps = {
  trip: Trip;
  costs: TripCostView[];
  /** The trip's own money (its fund), or null when it has none. */
  fundBalancePence: number | null;
  /** Saving funds the money left over can go to. */
  funds: { id: string; name: string }[];
  /** What the trip's expenses come to. */
  spentPence: number;
  today: IsoDate;
  addCost: (tripId: string, cost: TripCostInput) => Promise<Change>;
  removeCost: (costId: string) => Promise<Change>;
  handleLeftover: (tripId: string, where: { to: string } | { spending: true }) => Promise<Change>;
};

const SPENDING = "spending";

/**
 * A trip with a budget (boards E4, E5, J14–J18): before it, what's saved and what to set aside a
 * month; during it, the spending money left and what that is a day; after it, what was left over
 * (moved on once, to savings unless picked otherwise). The plan lists the known costs and the
 * spending money. Nothing for a trip without a budget.
 */
export function TripPlanCard({ trip, costs, fundBalancePence, funds, spentPence, today, addCost, removeCost, handleLeftover }: TripPlanCardProps) {
  const { m, fmt } = useI18n();
  const t_ = m.trips;
  const router = useRouter();
  const headingId = useId();
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const savingsGuess = funds.find((f) => /sav|儲蓄/i.test(f.name))?.id ?? funds[0]?.id ?? SPENDING;
  const [moveTo, setMoveTo] = useState(savingsGuess);
  const plan = tripPlan({ budgetPence: trip.budgetPence, costs, start: trip.startDate, end: trip.endDate }, spentPence, today);
  if (!plan || trip.budgetPence === null) return null;
  const budget = trip.budgetPence;
  // Running low (R30, H3-9): from day 3, the pace so far would use up the spending money.
  const pace = tripPace({ potPence: plan.spendingPence, spentPence, dayIndex: plan.dayIndex, days: plan.days });

  function run(change: () => Promise<Change>) {
    start(async () => {
      const result = await change();
      setError(result.error ?? null);
      if (!result.error) router.refresh();
    });
  }

  const saved = fundBalancePence ?? 0;
  const monthly = monthlyToSave(budget - saved, today, trip.startDate);
  const leftover = fundBalancePence ?? Math.max(0, plan.leftoverPence);
  const askLeftover = plan.stage === "after" && trip.fundId !== null && trip.leftoverHandledAt === null && leftover > 0;

  return (
    <Card as="section" className="flex flex-col gap-4">
      <div role="region" aria-labelledby={headingId} className="flex flex-col gap-4">
        <h2 id={headingId} className="text-caption font-semibold text-muted">
          {t_.budgetTitle}
        </h2>
        {error ? (
          <div role="alert">
            <Notice tone="danger">{error}</Notice>
          </div>
        ) : null}

        {plan.stage === "before" ? (
          <div className="flex flex-col gap-2">
            <p className="text-body text-text">{t_.savedOf(fmt.money(saved), fmt.money(budget))}</p>
            <ProgressBar percent={fundProgressPercent(saved, budget) ?? 0} state="normal" label={t_.savedOf(fmt.money(saved), fmt.money(budget))} />
            {monthly > 0 ? <p className="text-caption text-muted">{t_.setAside(fmt.money(monthly), fmt.dayMonth(trip.startDate))}</p> : null}
          </div>
        ) : plan.stage === "during" ? (
          <div className="flex flex-col gap-1">
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-body text-muted">{t_.spendingLeft}</p>
              {plan.leftPence < 0 ? (
                <Badge tone="danger">{t_.overBudget}</Badge>
              ) : pace === "spending_fast" ? (
                <Badge tone="warning">{m.ui.status.spending_fast}</Badge>
              ) : (
                <Badge tone="positive">{t_.onTrack}</Badge>
              )}
            </div>
            <p className="text-display font-semibold tabular-nums text-text">
              <Money pence={Math.max(0, plan.leftPence)} />
            </p>
            <p className="text-caption text-muted">
              {plan.leftPence < 0 ? t_.overBy(fmt.money(-plan.leftPence)) : t_.perDayLeft(fmt.money(plan.perDayPence), plan.daysLeft)}
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-1">
            <p className="text-body text-text">
              {plan.leftoverPence < 0 ? t_.overBy(fmt.money(-plan.leftoverPence)) : t_.leftOver(fmt.money(plan.leftoverPence))}
            </p>
            <p className="text-caption text-muted">{t_.spentOf(fmt.money(spentPence + plan.knownPence), fmt.money(budget))}</p>
          </div>
        )}

        <ul aria-label={t_.planTitle} className="flex flex-col divide-y divide-border">
          {costs.map((c) => (
            <li key={c.id} className="flex items-center gap-2 py-2 text-body">
              <span className="min-w-0 flex-1 truncate text-text">{c.name}</span>
              <Badge tone={c.booked ? "positive" : "neutral"}>{c.booked ? t_.booked : t_.estimate}</Badge>
              <Money pence={c.booked && c.paidPence !== null ? c.paidPence : c.plannedPence} />
              {plan.stage !== "after" ? (
                <IconButton icon="close" label={t_.removeCost(c.name)} onClick={() => run(() => removeCost(c.id))} disabled={busy} />
              ) : null}
            </li>
          ))}
          <li className="flex items-center gap-2 py-2 text-body">
            <span className="min-w-0 flex-1 text-text">{t_.spendingMoney}</span>
            <Money pence={plan.spendingPence} />
          </li>
        </ul>
        {plan.stage !== "after" ? (
          <Button variant="secondary" onClick={() => setAdding(true)} disabled={busy}>
            {t_.addCost}
          </Button>
        ) : null}

        {askLeftover ? (
          <div className="flex flex-col gap-3 rounded-lg bg-card-raised p-3">
            <p className="text-body text-text">{t_.leftoverQuestion(fmt.money(leftover))}</p>
            <Select
              label={t_.moveTo}
              value={moveTo}
              onChange={(e) => setMoveTo(e.target.value)}
              options={[...funds.map((f) => ({ value: f.id, label: f.name })), { value: SPENDING, label: t_.backToSpending }]}
            />
            <Button
              variant="primary"
              onClick={() => run(() => handleLeftover(trip.id, moveTo === SPENDING ? { spending: true } : { to: moveTo }))}
              disabled={busy}
            >
              {t_.moveLeftover(fmt.money(leftover))}
            </Button>
          </div>
        ) : null}
      </div>

      {adding ? (
        <TripCostSheet
          onClose={() => setAdding(false)}
          onSave={(cost) => {
            setAdding(false);
            run(() => addCost(trip.id, cost));
          }}
        />
      ) : null}
    </Card>
  );
}
