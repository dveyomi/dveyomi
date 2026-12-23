"use client";

import { useI18n } from "@/i18n/client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button, Card, Checkbox, EmptyState, FormError, Icon, IconButton, IconCircle, ListCard, ListPickerSheet, Money, PickerRow, ScreenHeader, focusRing } from "@/components/ds";
import { flagFor, type IsoDate } from "@/lib/calc";
import { TripCostSheet } from "./TripCostSheet";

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
 * On ds (Task 12): no board of its own, so it takes F4's form shape and the ds parts.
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
  const router = useRouter();
  const [picking, setPicking] = useState(false);
  const nameMatch = trips.find((t) => t.name.toLowerCase().includes(fund.name.toLowerCase()) || fund.name.toLowerCase().includes(t.name.toLowerCase()));
  const [tripId, setTripId] = useState(nameMatch?.id ?? trips[0]?.id ?? "");
  const [moveSpent, setMoveSpent] = useState(true);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [paid, setPaid] = useState<{ name: string; amountPence: number }[]>([]);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const trip = trips.find((t) => t.id === tripId);

  const header = <ScreenHeader kind="close" title={t_.turnIntoTrip} onClose={() => router.push(`/budget/funds/${fund.id}`)} />;
  if (!trip) {
    return (
      <div className="flex flex-col gap-4">
        {header}
        <Card>
          <EmptyState icon="plane" title={t_.convertNoTripTitle} body={t_.convertNoTripBody(fund.name)} action={{ label: t_.newTrip, href: "/expenses/trips/new" }} />
        </Card>
      </div>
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

  const heading = "mx-1 -mb-2 text-label font-semibold text-muted";
  return (
    <form
      className="flex flex-1 flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      {header}
      {error ? <FormError>{error}</FormError> : null}
      <Card>
        <div className="flex items-center gap-3">
          <IconCircle icon="wallet" tone="brand" />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-row font-semibold text-text">{t_.convertTitle(fund.name, `${flag ?? "✈"} ${trip.name}`)}</span>
            <span className="text-caption text-muted">{t_.convertBecomes(range)}</span>
          </span>
          <span className="text-row font-semibold tabular-nums">
            <Money pence={fund.balancePence} />
          </span>
        </div>
      </Card>
      {trips.length > 1 ? <PickerRow icon="plane" label={t_.whichTrip} value={trip.name} onOpen={() => setPicking(true)} /> : null}

      <h2 className={heading}>{t_.convertSpentStep}</h2>
      <ListCard startsWith="row">
        <div className="flex min-h-row items-center gap-3">
          {trip.spent.ids.length > 0 ? <Checkbox label={t_.convertMove} hideLabel checked={moveSpent} onChange={setMoveSpent} /> : null}
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-row font-medium text-text">{t_.convertMove}</span>
            <span className="text-caption text-muted">{t_.convertMoveHint(trip.spent.ids.length, fmt.dayMonth(trip.startDate))}</span>
          </span>
          <span className="text-row font-semibold tabular-nums">
            <Money pence={trip.spent.totalPence} />
          </span>
        </div>
      </ListCard>

      <h2 className={heading}>{t_.convertBeforeStep}</h2>
      <ListCard startsWith="row">
        {trip.before.length === 0 ? (
          <p className="py-3 text-body text-muted">{t_.convertBeforeNone}</p>
        ) : (
          <ul aria-label={t_.convertBeforeStep} className="flex flex-col">
            {trip.before.map((e) => (
              <li key={e.id} className="flex min-h-row items-center gap-3 border-b border-border last:border-b-0">
                <Checkbox label={e.name} hideLabel checked={picked.has(e.id)} onChange={() => toggle(e.id)} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-row text-text">{e.name}</span>
                  <span className="text-caption text-muted">{fmt.shortDate(e.date)}</span>
                </span>
                <span className="text-row tabular-nums">
                  <Money pence={e.amountPence} />
                </span>
              </li>
            ))}
          </ul>
        )}
      </ListCard>

      <h2 className={heading}>{t_.convertOutsideStep}</h2>
      <ListCard startsWith="row">
        {paid.length > 0 ? (
          <ul aria-label={t_.convertOutsideStep} className="flex flex-col">
            {paid.map((c, i) => (
              <li key={`${c.name}-${i}`} className="flex min-h-row items-center gap-3 border-b border-border">
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-row font-medium text-text">{c.name}</span>
                  <span className="text-caption text-muted">{t_.alreadyPaidHint}</span>
                </span>
                <span className="text-row tabular-nums">
                  <Money pence={c.amountPence} />
                </span>
                <IconButton icon="close" tone="plain" label={t_.removeCost(c.name)} onClick={() => setPaid((p) => p.filter((_, j) => j !== i))} />
              </li>
            ))}
          </ul>
        ) : null}
        <button type="button" onClick={() => setAdding(true)} className={`flex min-h-icon-button items-center gap-1.5 rounded-md text-row font-semibold text-accent-fg ${focusRing}`}>
          <Icon name="plus" size="sm" />
          {t_.addAlreadyPaid}
        </button>
      </ListCard>

      <div className="mt-auto pt-4 pb-2">
        <Button type="submit" size="bottom" variant="primary" disabled={busy}>
          {busy ? m.common.saving : t_.convertSubmit}
        </Button>
      </div>

      <ListPickerSheet
        title={t_.whichTrip}
        open={picking}
        onClose={() => setPicking(false)}
        options={trips.map((t) => ({ value: t.id, name: t.name, detail: `${fmt.dayMonth(t.startDate)} – ${fmt.dayMonth(t.endDate)}` }))}
        value={tripId}
        onChange={setTripId}
      />

      <TripCostSheet
        open={adding}
        onClose={() => setAdding(false)}
        onSave={(cost) => {
          setAdding(false);
          setPaid((p) => [...p, { name: cost.name, amountPence: cost.paidPence ?? cost.plannedPence }]);
        }}
      />
    </form>
  );
}
