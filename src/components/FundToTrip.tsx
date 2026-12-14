"use client";

import { useI18n } from "@/i18n/client";
import { useState, useTransition } from "react";
import { ButtonLink, Card, Checkbox, EmptyState, FormActions, Icon, IconButton, Money, Notice, Select } from "@/components/ui";
import { flagFor, type IsoDate } from "@/lib/calc";
import { TripCostSheet } from "./TripPlanParts";

type Expense = { id: string; name: string; date: IsoDate; amountPence: number };
export type ConvertibleTrip = {
  id: string;
  name: string;
  flag: string | null;
  startDate: IsoDate;
  endDate: IsoDate;
  /** The trip's own expenses so far that could move into its money (not paid from a fund, not recurring). */
  spent: { ids: string[]; totalPence: number };
  /** Expenses before the trip that look like it (flights, a stay…), offered one by one. */
  before: Expense[];
};
export type ConvertInput = { fundId: string; tripId: string; transactionIds: string[]; alreadyPaid: { name: string; amountPence: number }[] };

/**
 * "Turn your Taiwan fund into the trip" (board 2e), once: the fund becomes the trip's money;
 * 1. what's been spent on the trip so far moves into it (on by default: your budget gets it back);
 * 2. things paid before the trip, in the app, can be ticked to move too;
 * 3. things paid outside the app are added as booked costs, from no budget.
 */
export function FundToTrip({
  fund,
  trips,
  convert,
}: {
  fund: { id: string; name: string; balancePence: number };
  trips: ConvertibleTrip[];
  convert: (input: ConvertInput) => Promise<{ error?: string } | void>;
}) {
  const { m, fmt } = useI18n();
  const t_ = m.trips;
  const nameMatch = trips.find((t) => t.name.toLowerCase().includes(fund.name.toLowerCase()) || fund.name.toLowerCase().includes(t.name.toLowerCase()));
  const [tripId, setTripId] = useState(nameMatch?.id ?? trips[0]?.id ?? "");
  const [moveSpent, setMoveSpent] = useState(true);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [paid, setPaid] = useState<{ name: string; amountPence: number }[]>([]);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const trip = trips.find((t) => t.id === tripId);

  if (!trip) {
    return (
      <Card>
        <EmptyState
          icon="plane"
          title={t_.convertNoTripTitle}
          body={t_.convertNoTripBody(fund.name)}
          action={
            <ButtonLink href="/expenses/trips/new" variant="primary" icon="plus">
              {t_.newTrip}
            </ButtonLink>
          }
        />
      </Card>
    );
  }

  const range = `${fmt.dayMonth(trip.startDate)} – ${fmt.dayMonth(trip.endDate)}`;
  const flag = trip.flag ?? flagFor(trip.name);
  const toggle = (id: string) =>
    setPicked((p) => {
      const next = new Set(p);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  function submit() {
    const transactionIds = [...(moveSpent ? trip!.spent.ids : []), ...trip!.before.filter((e) => picked.has(e.id)).map((e) => e.id)];
    start(async () => {
      const result = await convert({ fundId: fund.id, tripId: trip!.id, transactionIds, alreadyPaid: paid });
      if (result?.error) setError(result.error);
    });
  }

  const heading = "mx-1 -mb-2 text-caption font-semibold text-muted";
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      {error ? (
        <div role="alert">
          <Notice tone="danger">{error}</Notice>
        </div>
      ) : null}
      <Card className="flex items-center gap-3">
        <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-pill bg-accent-tint text-accent-tint-ink">
          <Icon name="wallet" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-row font-semibold text-text">{t_.convertTitle(fund.name, `${flag ?? "✈"} ${trip.name}`)}</span>
          <span className="text-caption text-muted">{t_.convertBecomes(range)}</span>
        </span>
        <span className="text-row font-semibold tabular-nums">
          <Money pence={fund.balancePence} />
        </span>
      </Card>
      {trips.length > 1 ? (
        <Select label={t_.whichTrip} value={tripId} onChange={(e) => setTripId(e.target.value)} options={trips.map((t) => ({ value: t.id, label: t.name }))} />
      ) : null}

      <h2 className={heading}>{t_.convertSpentStep}</h2>
      <Card className="flex items-center gap-3 py-2">
        <Checkbox checked={moveSpent} onChange={setMoveSpent} disabled={trip.spent.ids.length === 0}>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-body font-medium text-text">{t_.convertMove}</span>
            <span className="text-caption text-muted">{t_.convertMoveHint(trip.spent.ids.length, fmt.dayMonth(trip.startDate))}</span>
          </span>
        </Checkbox>
        <span className="text-body font-semibold tabular-nums">
          <Money pence={trip.spent.totalPence} />
        </span>
      </Card>

      <h2 className={heading}>{t_.convertBeforeStep}</h2>
      <Card className="flex flex-col py-1">
        {trip.before.length === 0 ? (
          <p className="py-3 text-body text-muted">{t_.convertBeforeNone}</p>
        ) : (
          <ul aria-label={t_.convertBeforeStep} className="flex flex-col divide-y divide-border">
            {trip.before.map((e) => (
              <li key={e.id} className="flex items-center gap-3 py-1">
                <Checkbox checked={picked.has(e.id)} onChange={() => toggle(e.id)}>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-body text-text">{e.name}</span>
                    <span className="text-caption text-muted">{fmt.shortDate(e.date)}</span>
                  </span>
                </Checkbox>
                <Money pence={e.amountPence} />
              </li>
            ))}
          </ul>
        )}
      </Card>

      <h2 className={heading}>{t_.convertOutsideStep}</h2>
      <Card className="flex flex-col py-1">
        {paid.length > 0 ? (
          <ul aria-label={t_.convertOutsideStep} className="flex flex-col divide-y divide-border">
            {paid.map((c, i) => (
              <li key={`${c.name}-${i}`} className="flex items-center gap-3 py-2">
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-body font-medium text-text">{c.name}</span>
                  <span className="text-caption text-muted">{t_.alreadyPaidHint}</span>
                </span>
                <Money pence={c.amountPence} />
                <IconButton icon="close" label={t_.removeCost(c.name)} onClick={() => setPaid((p) => p.filter((_, j) => j !== i))} />
              </li>
            ))}
          </ul>
        ) : null}
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="flex min-h-11 items-center gap-1.5 text-row font-semibold text-accent-fg"
        >
          <Icon name="plus" size="sm" />
          {t_.addAlreadyPaid}
        </button>
      </Card>

      <FormActions primary={{ label: t_.convertSubmit, busy, busyLabel: m.common.saving }} />

      {adding ? (
        <TripCostSheet
          onClose={() => setAdding(false)}
          onSave={(cost) => {
            setAdding(false);
            setPaid((p) => [...p, { name: cost.name, amountPence: cost.paidPence ?? cost.plannedPence }]);
          }}
        />
      ) : null}
    </form>
  );
}
