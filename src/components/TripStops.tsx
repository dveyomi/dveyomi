"use client";

import { keepOpened } from "@/lib/openedRow";
import { useI18n } from "@/i18n/client";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition, type FormEvent } from "react";
import { BottomSheet, Button, Card, Chip, DateRangeSheet, FormError, ListRow, PickerRow, RowInput, ScreenHeader, focusRing } from "@/components/ds";
import { daysBetween, flagFor, formatStopRange, stopClash, stopSpending, stopTrimmedBy, type IsoDate } from "@/lib/calc";
import { isIsoDate } from "@/lib/validation/expense";
import { validateTripStop, type TripStopInput } from "@/lib/validation/trip";
import Link from "next/link";

type Change = { error?: string };
type Stop = { id: string; place: string; flag: string | null; startDate: string; endDate: string };
type Trip = { id: string; name: string; flag?: string | null; startDate: string; endDate: string };

type TripStopsProps = {
  trip: Trip;
  stops: Stop[];
  /** The trip's expenses, for what each stop cost. */
  txns: { date: string; amountPence: number }[];
  today: IsoDate;
  addStop: (tripId: string, stop: TripStopInput) => Promise<Change>;
};

const byStart = (stops: Stop[]) => [...stops].sort((a, b) => (a.startDate < b.startDate ? -1 : a.startDate > b.startDate ? 1 : 0));
const asCalc = (stops: Stop[]) => stops as { id: string; place: string; startDate: IsoDate; endDate: IsoDate }[];

/**
 * Stops inside one trip (H3-16, option A): one budget and one day figure for the whole trip; stops only
 * say where you were, so each place's spending shows. A line joins them: a filled dot once a stop has
 * started, a ring before. Each opens its own screen (H3-18). With no stops, just a way to add the first.
 */
export function TripStops({ trip, stops, txns, today, addStop }: TripStopsProps) {
  const { m, fmt, locale } = useI18n();
  const t_ = m.trips;
  const router = useRouter();
  const headingId = useId();
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();

  const sorted = byStart(stops);
  const figures = new Map(stopSpending(asCalc(sorted), txns as { date: IsoDate; amountPence: number }[], today).map((f) => [f.id, f]));

  function save(stop: TripStopInput) {
    start(async () => {
      const result = await addStop(trip.id, stop);
      setError(result.error ?? null);
      if (!result.error) {
        setAdding(false);
        router.refresh();
      }
    });
  }

  const sheet = adding ? <StopSheet stops={sorted} firstMonth={trip.startDate.slice(0, 7)} busy={busy} onClose={() => setAdding(false)} onSave={save} /> : null;

  if (sorted.length === 0)
    return (
      <div className="flex flex-col items-start gap-1">
        <Button size="card" variant="tonal" onClick={() => setAdding(true)} disabled={busy}>
          {t_.addStop}
        </Button>
        <p className="text-caption text-muted">{t_.addStopHint}</p>
        {error ? <FormError>{error}</FormError> : null}
        {sheet}
      </div>
    );

  return (
    <>
      <Card labelledBy={headingId} layout="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <h2 id={headingId} className="text-heading font-semibold text-text">
            {t_.stopsTitle}
          </h2>
          <Button size="card" variant="text" hug onClick={() => setAdding(true)} disabled={busy}>
            {t_.addStop}
          </Button>
        </div>
        <ul aria-labelledby={headingId} className="flex flex-col">
          {sorted.map((s, i) => {
            const f = figures.get(s.id);
            const started = (f?.days ?? 0) > 0;
            const dates = formatStopRange(s.startDate as IsoDate, s.endDate as IsoDate, locale);
            const length = f?.now ? t_.stopDayN(f.days) : started ? t_.days(daysBetween(s.startDate, s.endDate) + 1) : null;
            return (
              <li key={s.id} className="relative flex gap-3">
                <span aria-hidden="true" className="flex w-3 shrink-0 flex-col items-center pt-5">
                  <span className={`size-3 shrink-0 rounded-pill ${started ? "bg-accent" : "border-selected border-border-field bg-card"}`} />
                  {i < sorted.length - 1 ? <span className="w-0.5 flex-1 bg-border" /> : null}
                </span>
                <Link href={`/expenses/trips/${trip.id}/stops/${s.id}`} onClick={() => keepOpened(`/expenses/trips/${trip.id}/stops/${s.id}`, { name: s.place, dateLabel: dates })} className={`flex min-h-16 min-w-0 flex-1 items-start justify-between gap-3 py-3 ${focusRing}`}>
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="truncate text-body font-semibold text-text">{s.place}</span>
                    <span className="flex items-center gap-2 text-caption text-muted">
                      {length ? `${dates} · ${length}` : dates}
                      {f?.now ? (
                        <Chip size="read" tone="brand">
                          {t_.stopNow}
                        </Chip>
                      ) : null}
                    </span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-0.5 tabular-nums">
                    <span className="text-body font-semibold text-text">{started ? fmt.moneyWhole(f!.spentPence) : "—"}</span>
                    {started && f?.perDayPence != null ? <span className="text-caption text-muted">{t_.stopPerDay(fmt.moneyWhole(f.perDayPence))}</span> : null}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </Card>
      <Card>
        <p className="text-label text-muted">{t_.stopsNoteBoard}</p>
      </Card>
      {error ? <FormError>{error}</FormError> : null}
      {sheet}
    </>
  );
}

/** Add a stop (H3-17): the place (its flag follows the name), its dates, what that changes, and Add stop. */
/** Also New trip's (H3-15), for its draft stops. */
export function StopSheet({ stops, firstMonth, busy, onSave, onClose }: { stops: Stop[]; firstMonth: string; busy: boolean; onSave: (stop: TripStopInput) => void; onClose: () => void }) {
  const i18n = useI18n();
  const { m, fmt, locale } = i18n;
  const t_ = m.trips;
  const [place, setPlace] = useState("");
  const [range, setRange] = useState({ start: "", end: "" });
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const flag = flagFor(place);
  const ready = isIsoDate(range.start) && isIsoDate(range.end);
  const trimmed = ready ? stopTrimmedBy(asCalc(stops), range.start as IsoDate, range.end as IsoDate) : null;
  // No two stops share a day: one that trimming can't fix is named before saving (add_trip_stop, 0040).
  const clash = ready ? stopClash(asCalc(stops), range.start as IsoDate, range.end as IsoDate) : null;

  function submit(e: FormEvent) {
    e.preventDefault();
    // On New trip the sheet sits inside the trip's form (H3-15): adding a stop doesn't submit the trip.
    e.stopPropagation();
    const checked = validateTripStop({ place, flag, startDate: range.start, endDate: range.end }, i18n);
    if (!checked.ok) return setError(checked.error);
    onSave(checked.input);
  }

  return (
    <BottomSheet open onClose={onClose} title={t_.addStop} dismiss="done">
      <form onSubmit={submit} noValidate className="flex flex-col gap-3">
        <RowInput
          label={t_.stopPlace}
          value={place}
          onChange={(e) => setPlace(e.target.value)}
          placeholder={t_.stopPlaceHint}
          autoComplete="off"
          end={flag ? <span aria-hidden="true">{flag}</span> : null}
        />
        <PickerRow label={t_.stopDates} value={ready ? formatStopRange(range.start as IsoDate, range.end as IsoDate, locale) : t_.choose} onOpen={() => setPicking(true)} />
        <p className="px-1 text-caption text-muted">{[trimmed ? t_.stopTrims(trimmed.place, fmt.dayMonth(trimmed.endDate)) : null, t_.stopDatesHint].filter(Boolean).join(" ")}</p>
        {clash ? <FormError>{m.errors.stopOverlap(clash.place)}</FormError> : error ? <FormError>{error}</FormError> : null}
        <Button size="bottom" variant="primary" type="submit" disabled={busy || !place.trim() || !ready || clash !== null}>
          {t_.saveStop}
        </Button>
      </form>
      <DateRangeSheet
        title={t_.stopDates}
        open={picking}
        onClose={() => setPicking(false)}
        start={isIsoDate(range.start) ? range.start : null}
        end={isIsoDate(range.end) ? range.end : null}
        onChange={({ start, end }) => setRange({ start: start ?? "", end: end ?? "" })}
        month={range.start ? range.start.slice(0, 7) : (stops.at(-1)?.startDate.slice(0, 7) ?? firstMonth)}
      />
    </BottomSheet>
  );
}

type StopTxn = { id: string; name: string; date: string; amountPence: number; category: string; paidWith: "card" | "cash" };

/** One stop's spending (H3-18): Spent here, a day and the days so far, the stop before, and its expenses. */
export function StopScreen({ trip, stops, stopId, txns, today, removeStop }: { trip: Trip; stops: Stop[]; stopId: string; txns: StopTxn[]; today: IsoDate; removeStop: (stopId: string) => Promise<Change> }) {
  const { m, fmt, locale } = useI18n();
  const t_ = m.trips;
  const router = useRouter();
  const listId = useId();
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const sorted = byStart(stops);
  const index = sorted.findIndex((s) => s.id === stopId);
  const stop = sorted[index];
  const before = index > 0 ? sorted[index - 1] : null;
  const figures = new Map(stopSpending(asCalc(sorted), txns as { date: IsoDate; amountPence: number }[], today).map((f) => [f.id, f]));
  const f = figures.get(stopId);
  const was = before ? figures.get(before.id) : undefined;
  // Each expense goes to the latest stop covering its date, as in stopSpending.
  const here = txns.filter((t) => [...sorted].reverse().find((s) => s.startDate <= t.date && t.date <= s.endDate)?.id === stopId).sort((a, b) => b.amountPence - a.amountPence);
  const flag = trip.flag ?? flagFor(trip.name);

  function remove() {
    start(async () => {
      const result = await removeStop(stopId);
      if (result.error) return setError(result.error);
      router.push(`/expenses/trips/${trip.id}`);
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <ScreenHeader kind="back" title={stop.place} backHref={`/expenses/trips/${trip.id}`} />
        <p className="text-center text-label text-muted">{`${formatStopRange(stop.startDate as IsoDate, stop.endDate as IsoDate, locale)} · ${t_.stopPartOfLower(flag ? `${flag} ${trip.name}` : trip.name)}`}</p>
      </div>
      <Card layout="flex flex-col gap-1">
        <span className="text-label text-muted">{t_.stopSpent}</span>
        <span className="text-amount font-semibold tracking-tight text-text tabular-nums">{fmt.moneyWhole(f?.spentPence ?? 0)}</span>
        <span className="text-body text-text tabular-nums">
          {f && f.perDayPence !== null ? `${t_.stopPerDay(fmt.moneyWhole(f.perDayPence))} · ${t_.stopDaysSoFar(f.days)}` : t_.stopNotStarted}
        </span>
        {before && was?.perDayPence != null ? (
          <p className="mt-2 border-t border-border pt-3 text-label text-muted">{t_.stopCompare(before.place, fmt.moneyWhole(was.perDayPence))}</p>
        ) : null}
      </Card>
      {here.length > 0 ? (
        <Card padding="list" label={t_.stopSpentIn(stop.place)}>
          <ul aria-label={t_.stopSpentIn(stop.place)} id={listId}>
            {here.map((t) => (
              <li key={t.id}>
                <ListRow icon={null} title={t.name} detail={`${t.category} · ${t.paidWith === "cash" ? m.cash.cashChoice : m.cash.card}`} amount={fmt.moneyWhole(t.amountPence)} href={`/expenses/${t.id}`} />
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
      {error ? <FormError>{error}</FormError> : null}
      <Button size="bottom" variant="text" onClick={remove} disabled={busy}>
        {t_.removeStop}
      </Button>
    </div>
  );
}
