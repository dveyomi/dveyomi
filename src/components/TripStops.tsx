"use client";

import { useI18n } from "@/i18n/client";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition, type FormEvent } from "react";
import { BottomSheet, Button, Card, DateRangeRow, Notice, TextField } from "@/components/ui";
import { focusRing } from "@/components/ui/focus";
import { daysBetween, flagFor, stopSpending, type IsoDate } from "@/lib/calc";
import { isIsoDate } from "@/lib/validation/expense";
import { validateTripStop, type TripStopInput } from "@/lib/validation/trip";
import { TripFlag } from "./TripPlanParts";

type Change = { error?: string };
type Stop = { id: string; place: string; flag: string | null; startDate: string; endDate: string };

type TripStopsProps = {
  trip: { id: string; name: string; startDate: string; endDate: string };
  stops: Stop[];
  /** The trip's expenses, for what each stop cost. */
  txns: { date: string; amountPence: number }[];
  today: IsoDate;
  addStop: (tripId: string, stop: TripStopInput) => Promise<Change>;
  removeStop: (stopId: string) => Promise<Change>;
};

/**
 * Stops inside one trip (boards FA1–FA3, option A): one budget and one day figure for the whole
 * trip; stops only say where you were, so each place's spending shows. With no stops, just a way
 * to add the first.
 */
export function TripStops({ trip, stops, txns, today, addStop, removeStop }: TripStopsProps) {
  const { m, fmt } = useI18n();
  const t_ = m.trips;
  const router = useRouter();
  const headingId = useId();
  const [adding, setAdding] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();

  const sorted = [...stops].sort((a, b) => (a.startDate < b.startDate ? -1 : a.startDate > b.startDate ? 1 : 0));
  const figures = new Map(stopSpending(sorted as { id: string; startDate: IsoDate; endDate: IsoDate }[], txns as { date: IsoDate; amountPence: number }[], today).map((f) => [f.id, f]));
  const dates = (s: Stop) => fmt.periodRange(s.startDate as IsoDate, s.endDate as IsoDate);

  function run(change: () => Promise<Change>, after?: () => void) {
    start(async () => {
      const result = await change();
      setError(result.error ?? null);
      if (!result.error) {
        after?.();
        router.refresh();
      }
    });
  }

  const addButton = (
    <Button variant="secondary" onClick={() => setAdding(true)} disabled={busy}>
      {t_.addStop}
    </Button>
  );
  const open = sorted.find((s) => s.id === openId) ?? null;
  const openIndex = open ? sorted.indexOf(open) : -1;
  const before = openIndex > 0 ? sorted[openIndex - 1] : null;

  return (
    <>
      {sorted.length === 0 ? (
        <div className="flex flex-col items-start gap-1">
          {addButton}
          <p className="text-caption text-muted">{t_.addStopHint}</p>
        </div>
      ) : (
        <Card as="section" labelledBy={headingId} className="flex flex-col gap-3">
          <h2 id={headingId} className="text-heading font-semibold text-text">
            {t_.stopsTitle}
          </h2>
          <ul aria-labelledby={headingId} className="flex flex-col [&>*+*]:border-t [&>*+*]:border-border">
            {sorted.map((s) => {
              const f = figures.get(s.id);
              return (
                <li key={s.id}>
                  <button type="button" onClick={() => setOpenId(s.id)} className={`flex w-full min-h-14 items-center gap-3 py-2.5 text-left ${focusRing}`}>
                    <TripFlag flag={s.flag} />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="flex items-center gap-2">
                        <span className="truncate text-body font-semibold text-text">{s.place}</span>
                        {f?.now ? <span className="rounded-pill bg-accent-tint px-2 py-0.5 text-caption font-semibold text-accent-tint-ink">{t_.stopNow}</span> : null}
                      </span>
                      <span className="text-caption text-muted">{dates(s)}</span>
                    </span>
                    <span className="flex shrink-0 flex-col items-end">
                      <span className="text-body font-semibold text-text tabular-nums">{fmt.money(f?.spentPence ?? 0)}</span>
                      {f?.perDayPence != null ? <span className="text-caption text-muted tabular-nums">{t_.stopPerDay(fmt.money(f.perDayPence))}</span> : null}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="flex flex-col items-start gap-2">
            {addButton}
            <p className="text-caption text-muted">{t_.stopsNote}</p>
          </div>
        </Card>
      )}
      {error ? <Notice tone="danger">{error}</Notice> : null}
      {adding ? <StopSheet onClose={() => setAdding(false)} onSave={(stop) => run(() => addStop(trip.id, stop), () => setAdding(false))} /> : null}
      {open ? (
        <BottomSheet open onClose={() => setOpenId(null)} title={open.place}>
          <div className="flex flex-col gap-4">
            <p className="text-body text-muted">
              {dates(open)} · {t_.stopPartOf(trip.name)}
            </p>
            <div className="flex flex-col gap-1">
              <span className="text-caption text-muted">{t_.stopSpent}</span>
              <span className="text-stat font-semibold text-text tabular-nums">{fmt.money(figures.get(open.id)?.spentPence ?? 0)}</span>
              {(() => {
                const f = figures.get(open.id);
                if (!f || f.perDayPence === null) return <span className="text-label text-muted">{t_.stopNotStarted}</span>;
                return (
                  <span className="text-label text-muted">
                    <span>{t_.stopPerDay(fmt.money(f.perDayPence))}</span> · <span>{t_.stopDaysSoFar(f.days)}</span>
                  </span>
                );
              })()}
              {before && figures.get(before.id)?.perDayPence != null ? (
                <span className="text-label text-muted">{t_.stopCompare(before.place, fmt.money(figures.get(before.id)!.perDayPence!))}</span>
              ) : null}
            </div>
            <Button variant="secondary" size="lg" fullWidth disabled={busy} onClick={() => run(() => removeStop(open.id), () => setOpenId(null))}>
              {t_.removeStop}
            </Button>
          </div>
        </BottomSheet>
      ) : null}
    </>
  );
}

/** Add a stop (board FA2): the place (its flag follows the name) and its dates. */
function StopSheet({ onSave, onClose }: { onSave: (stop: TripStopInput) => void; onClose: () => void }) {
  const i18n = useI18n();
  const { m, fmt } = i18n;
  const t_ = m.trips;
  const [place, setPlace] = useState("");
  const [range, setRange] = useState({ start: "", end: "" });
  const [error, setError] = useState<string | null>(null);
  const shown = (d: string) => (isIsoDate(d) ? fmt.dayMonthYear(d) : "");
  const length = isIsoDate(range.start) && isIsoDate(range.end) && range.end >= range.start ? t_.days(daysBetween(range.start, range.end) + 1) : undefined;

  function submit(e: FormEvent) {
    e.preventDefault();
    const checked = validateTripStop({ place, flag: flagFor(place), startDate: range.start, endDate: range.end }, i18n);
    if (!checked.ok) return setError(checked.error);
    onSave(checked.input);
  }

  return (
    <BottomSheet open onClose={onClose} title={t_.addStop} dismiss="cancel">
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <TextField label={t_.stopPlace} value={place} onChange={(e) => setPlace(e.target.value)} placeholder={t_.stopPlaceHint} autoComplete="off" autoFocus />
        <DateRangeRow
          labels={{ starts: t_.starts, ends: t_.ends }}
          start={range.start}
          end={range.end}
          shownStart={shown(range.start)}
          shownEnd={shown(range.end)}
          summary={length}
          onChange={setRange}
        />
        <p className="text-caption text-muted">{t_.stopDatesHint}</p>
        {error ? <Notice tone="danger">{error}</Notice> : null}
        <Button type="submit" variant="primary" size="lg" fullWidth>
          {t_.saveStop}
        </Button>
      </form>
    </BottomSheet>
  );
}
