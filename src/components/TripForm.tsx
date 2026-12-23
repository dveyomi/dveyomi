"use client";

import { useEffect, useLayoutEffect, useRef, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { useI18n } from "@/i18n/client";
import { AmountHero, Button, Card, Chip, DateRangeSheet, Emphasis, FormError, Icon, IconCircle, NumberedRow, PickerRow, PlanRow, RowInput, Switch, Toast, focusRing } from "@/components/ds";
import { addDays, clipStops, flagFor, formatStopRange, formatTripRange, stopTrimmedBy, tripPlan, type IsoDate } from "@/lib/calc";
import type { TripCostView } from "@/lib/data/trips";
import { MAX_NAME_LENGTH } from "@/lib/validation/common";
import { isIsoDate } from "@/lib/validation/expense";
import { validateTrip, type TripCostInput, type TripField, type TripStopInput } from "@/lib/validation/trip";
import { TripBookSheet } from "./TripBookSheet";
import { TripCostSheet } from "./TripCostSheet";
import { TripFlagSheet } from "./TripFlagSheet";
import { StopSheet } from "./TripStops";
import { costLook } from "./tripLooks";

export type TripFormValues = {
  name: string;
  place: string;
  /** "" until chosen (H1-3). */
  startDate: string;
  endDate: string;
  /** The flag shown; undefined follows the name. */
  flag?: string | null;
  /** The budget in pence, or null for a trip that is only tracked. */
  budgetPence?: number | null;
};
type Result = { error: string; field?: TripField } | void;
type Change = { error?: string };

/** A saved trip's plan, edited in place (H4-10): its costs change at once; the rest saves with the form. */
export type SavedPlan = {
  tripId: string;
  costs: TripCostView[];
  spentPence: number;
  today: IsoDate;
  /** The trip has its own money (H4-10's "Saved in the trip's pot before you left", once it's begun). */
  hasPot: boolean;
  addCost: (tripId: string, cost: TripCostInput) => Promise<Change>;
  markBooked: (costId: string, paidPence: number) => Promise<Change>;
};

type TripFormProps = {
  initial: TripFormValues;
  /** Saves the typed values (the server checks them again); returns a problem, or navigates on success. */
  save: (raw: TripFormValues & { costs?: TripCostInput[]; stops?: TripStopInput[] }) => Promise<Result>;
  submitLabel: string;
  onSaved?: () => void;
  /** Opened from "Set a budget": the budget switch starts on. */
  startWithBudget?: boolean;
  /** Flags of the user's other trips, offered in the flag sheet. */
  recentFlags?: string[];
  /** Editing a saved trip (H4-10); without it, a new trip whose costs are kept here until Create (H1-10). */
  saved?: SavedPlan;
  /** Today, for the dates sheet's first month on a new trip. */
  today: IsoDate;
};

type Cost = TripCostInput & { id?: string; transactionId?: string | null; estimatePence?: number };

const price = (c: Cost) => (c.booked && c.paidPence !== null ? c.paidPence : c.plannedPence);

/**
 * New trip (H1-3 – H1-13) and Edit trip (H4-10): the name with its flag (picked from the name; tap to
 * choose, H1-4 – H1-7), the dates (H1-8), and Set a budget. With a budget: the amount, the known costs
 * (add, H1-11; tap an estimate to mark it booked, H1-12), and what's left to spend, a day, updating as you
 * type. Booking for less says where the difference went, with Undo (H1-13).
 */
export function TripForm({ initial, save, submitLabel, onSaved, startWithBudget = false, recentFlags = [], saved, today: realToday }: TripFormProps) {
  const i18n = useI18n();
  const { m, fmt, locale } = i18n;
  const t_ = m.trips;
  const [values, setValues] = useState(initial);
  const [pickedFlag, setPickedFlag] = useState<string | null | undefined>(initial.flag === undefined ? undefined : initial.flag);
  const [sheet, setSheet] = useState<"flag" | "dates" | "cost" | "stop" | null>(null);
  const [booking, setBooking] = useState<number | null>(null);
  const [budgetOn, setBudgetOn] = useState(startWithBudget || Boolean(initial.budgetPence));
  const [budgetText, setBudgetText] = useState(initial.budgetPence ? fmt.inputText(initial.budgetPence) : "");
  const [draft, setDraft] = useState<Cost[]>([]);
  // New trip's stops (H3-15), kept here until Create like its costs; shown once Add stops is tapped (H1-3).
  const [stopsOpen, setStopsOpen] = useState(false);
  const [stops, setStops] = useState<TripStopInput[]>([]);
  // The stops new dates took off (they fell wholly outside them), said once under the list.
  const [stopsOff, setStopsOff] = useState<string[]>([]);
  // A first day tapped in the dates sheet, kept apart until the last is tapped: half-picked dates never
  // replace the trip's (closing the sheet then keeps the old ones).
  const [pickedStart, setPickedStart] = useState<IsoDate | null>(null);
  // The fixed footer (Create, and the toast above it) changes height; the form keeps that much room at
  // its end so nothing sits under it when scrolled to the bottom (H1-13).
  const footerRef = useRef<HTMLDivElement>(null);
  const [footerHeight, setFooterHeight] = useState<number | null>(null);
  useLayoutEffect(() => {
    const el = footerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const measure = () => setFooterHeight(el.offsetHeight);
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    measure();
    return () => observer.disconnect();
  }, []);
  const [saving, startSaving] = useTransition();
  const [error, setError] = useState<{ message: string; field?: TripField } | null>(null);
  const [gain, setGain] = useState<{ n: number; index: number; was: Cost; gainPence: number } | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const costs: Cost[] = saved ? saved.costs : draft;
  const flag = pickedFlag !== undefined ? pickedFlag : flagFor(values.name);
  const budgetPence = budgetOn ? fmt.parseOptional(budgetText) || null : null;
  const datesOk = isIsoDate(values.startDate) && isIsoDate(values.endDate) && values.endDate >= values.startDate;
  // A new trip is planned as before it starts; a saved one as of today.
  const asOf = saved?.today ?? (isIsoDate(values.startDate) ? addDays(values.startDate, -1) : realToday);
  const spentPence = saved?.spentPence ?? 0;
  const planOf = (list: Cost[]) => (budgetPence && datesOk ? tripPlan({ budgetPence, costs: list, start: values.startDate, end: values.endDate }, spentPence, asOf) : null);
  const plan = planOf(costs);
  const during = plan !== null && plan.stage === "during";
  const ready = values.name.trim() !== "" && datesOk && (!budgetOn || budgetPence !== null);

  useEffect(() => {
    if (error?.field) formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [error]);

  const fieldError = (field: TripField) => (error?.field === field ? error.message : undefined);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    const draftCosts = draft.map(({ name, plannedPence, paidPence, booked }) => ({ name, plannedPence, paidPence, booked }));
    const raw = { ...values, flag, budgetPence, ...(!saved && budgetPence ? { costs: draftCosts } : {}), ...(!saved && stops.length > 0 ? { stops } : {}) };
    const checked = validateTrip(raw, i18n);
    if (!checked.ok) return setError({ message: checked.error, field: checked.field });
    if (budgetOn && !budgetPence) return setError({ message: m.tripChecks.budget, field: "budget" });
    setError(null);
    startSaving(async () => {
      const result = await save(raw);
      if (result) setError({ message: result.error, field: result.field });
      else onSaved?.();
    });
  }

  /**
   * A draft stop (H3-15), by a saved trip's rules (`add_trip_stop`): one starting inside the stop before
   * and running past its end ends that one the day before (the sheet refuses any other overlap), and dates
   * outside the trip make the trip longer.
   */
  function addStop(stop: TripStopInput) {
    setSheet(null);
    setStopsOff([]);
    setStops((all) => {
      const listed = all.map((s, i) => ({ ...s, id: String(i) }));
      const trimmed = stopTrimmedBy(listed, stop.startDate, stop.endDate);
      const kept = all.map((s, i) => (trimmed && String(i) === trimmed.id ? { ...s, endDate: trimmed.endDate } : s));
      return [...kept, stop].sort((a, b) => (a.startDate < b.startDate ? -1 : 1));
    });
    // The dates take in every stop, and the Dates row shows it: Create never widens them unseen.
    const all = [...stops, stop];
    const first = all.reduce((d, s) => (s.startDate < d ? s.startDate : d), datesOk ? values.startDate : stop.startDate);
    const last = all.reduce((d, s) => (s.endDate > d ? s.endDate : d), datesOk ? values.endDate : stop.endDate);
    setValues((v) => ({ ...v, startDate: first, endDate: last }));
  }

  /** The plan with one cost changed or added: spending money (left, while away) and a day. */
  function withCost(index: number | null, cost: Cost) {
    const p = planOf(index === null ? [...costs, cost] : costs.map((c, i) => (i === index ? cost : c)))!;
    return { spendingPence: during ? p.leftPence : p.spendingPence, perDayPence: p.perDayPence, leftPence: p.leftPence };
  }

  function addCost(cost: TripCostInput) {
    setSheet(null);
    if (!saved) return setDraft((all) => [...all, cost]);
    startSaving(async () => {
      const result = await saved.addCost(saved.tripId, cost);
      setError(result.error ? { message: result.error } : null);
    });
  }

  function markBooked(index: number, paidPence: number) {
    setBooking(null);
    const was = costs[index];
    if (!saved) {
      setDraft((all) => all.map((c, i) => (i === index ? { ...c, booked: true, paidPence, estimatePence: c.plannedPence } : c)));
      if (was.plannedPence > paidPence) setGain((g) => ({ n: (g?.n ?? 0) + 1, index, was, gainPence: was.plannedPence - paidPence }));
      return;
    }
    startSaving(async () => {
      const result = await saved.markBooked(was.id!, paidPence);
      setError(result.error ? { message: result.error } : null);
    });
  }

  function detail(c: Cost): string | undefined {
    if (!c.booked || c.paidPence === null) return undefined;
    const estimate = c.estimatePence ?? (saved ? c.plannedPence : undefined);
    if (estimate !== undefined && c.paidPence < estimate) return t_.underEstimate(fmt.moneyTrim(estimate - c.paidPence));
    if (estimate !== undefined && c.paidPence > estimate) return t_.overEstimate(fmt.moneyTrim(c.paidPence - estimate));
    if (saved?.hasPot && saved.today >= values.startDate) return t_.paidFromPot;
    if (c.transactionId) return t_.bookedAndPaid;
    return undefined;
  }

  function detailEnd(c: Cost): ReactNode {
    if (!c.booked) return t_.estimate;
    // New trip: a green ✓ Booked (H1-13).
    if (!saved)
      return (
        <span className="inline-flex items-center gap-1 text-micro font-semibold text-positive-fg">
          <Icon name="check" size="xs" />
          {t_.booked}
        </span>
      );
    if (saved?.hasPot && saved.today >= values.startDate) return m.tripView.paid;
    return c.transactionId ? t_.bookedTick : t_.booked;
  }

  const names = costs.map((c) => c.name.toLowerCase());
  const namesText = names.length <= 2 ? names.join(t_.and) : `${names.slice(0, -1).join(", ")}${t_.and}${names.at(-1)}`;
  const known = costs.reduce((sum, c) => sum + price(c), 0);
  const rangeText = datesOk ? formatTripRange(values.startDate, values.endDate, locale) : t_.choose;
  const datesError = fieldError("startDate") ?? fieldError("endDate");
  const firstMonth = (isIsoDate(values.startDate) ? values.startDate : realToday).slice(0, 7);

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="flex flex-1 flex-col gap-4 pb-28" style={footerHeight === null ? undefined : { paddingBottom: footerHeight + 16 }}>
      {error && !error.field ? <FormError>{error.message}</FormError> : null}
      <RowInput
        label={t_.name}
        value={values.name}
        onChange={(e) => {
          setValues((v) => ({ ...v, name: e.target.value }));
          if (error?.field === "name") setError(null);
        }}
        error={fieldError("name")}
        maxLength={MAX_NAME_LENGTH}
        autoComplete="off"
        placeholder={t_.namePlaceholder}
        end={
          <button
            type="button"
            onClick={() => setSheet("flag")}
            aria-label={t_.chooseFlag}
            className={`flex h-9 min-w-13 shrink-0 items-center justify-center gap-0.5 rounded-cell bg-card-raised px-2 text-muted ${focusRing}`}
          >
            {flag ? (
              <span aria-hidden="true" className="text-title leading-none">
                {flag}
              </span>
            ) : (
              <Icon name="plane" size="sm" />
            )}
            <Icon name="chevron-down" size="xs" />
          </button>
        }
      />
      <p className="mx-1 -mt-2.5 text-caption text-muted">{t_.flagHint}</p>
      <PickerRow label={t_.dates} value={rangeText} onOpen={() => setSheet("dates")} />
      {datesError ? <FormError>{datesError}</FormError> : null}
      {saved ? (
        <p className="mx-1 -mt-2.5 text-caption text-muted">{t_.datesNote}</p>
      ) : stopsOpen ? (
        <section aria-labelledby="trip-stops-step" className="flex flex-col gap-2.5">
          <h2 id="trip-stops-step" className="mx-1 -mb-1.5 mt-1 text-caption font-semibold text-muted">
            {t_.stopsOptional}
          </h2>
          {stops.length > 0 ? (
            <ul aria-labelledby="trip-stops-step" className="flex flex-col gap-2.5">
              {stops.map((s, i) => (
                <NumberedRow
                  key={`${s.startDate}-${s.place}`}
                  n={i + 1}
                  name={s.place}
                  value={i === stops.length - 1 && s.endDate === values.endDate ? t_.stopOnwards(fmt.dayMonth(s.startDate)) : formatStopRange(s.startDate, s.endDate, locale)}
                  remove={{
                    label: t_.removeNamed(s.place),
                    onClick: () => {
                      setStops((all) => all.filter((_, j) => j !== i));
                      setStopsOff([]);
                    },
                  }}
                />
              ))}
            </ul>
          ) : null}
          {stopsOff.length > 0 ? (
            <p role="status" className="mx-1 -mt-1 text-caption text-muted">
              {t_.stopsOffDates(stopsOff.length <= 2 ? stopsOff.join(t_.and) : `${stopsOff.slice(0, -1).join(", ")}${t_.and}${stopsOff.at(-1)}`, stopsOff.length)}
            </p>
          ) : null}
          <button type="button" onClick={() => setSheet("stop")} className={`-mt-1.5 flex min-h-icon-button items-center gap-1.5 self-start px-1 text-label font-semibold text-accent-fg ${focusRing}`}>
            <Icon name="plus" size="sm" />
            {t_.addStop}
          </button>
          <p className="-mt-1.5 text-caption text-muted">{t_.firstStopOnly}</p>
        </section>
      ) : (
        <>
          <p className="mx-1 -mt-2.5 text-caption text-muted">{t_.datesNote}</p>
          <button type="button" onClick={() => setStopsOpen(true)} className={`-mt-1.5 flex min-h-icon-button items-center gap-1.5 self-start px-1 text-label font-semibold text-accent-fg ${focusRing}`}>
            <Icon name="plus" size="sm" />
            {t_.addStopsLine}
          </button>
        </>
      )}
      <div className="flex min-h-picker items-center gap-3 rounded-field border border-border-field bg-card py-1.5 pr-3 pl-3.5">
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-row">{t_.setBudget}</span>
          <span className="text-caption text-muted">{saved && budgetOn ? t_.budgetOnLine : budgetOn ? t_.setBudgetOnHint : t_.setBudgetHint}</span>
        </span>
        <Switch label={t_.setBudget} checked={budgetOn} onChange={setBudgetOn} />
      </div>

      {budgetOn ? (
        <>
          <div className="flex flex-col items-center pt-2 text-center">
            <span className="text-caption text-muted">{t_.budgetLabel}</span>
            <AmountHero
              label={t_.budgetLabel}
              size="form"
              caption={saved?.hasPot && saved.today >= values.startDate ? t_.savedInPot : undefined}
              value={budgetText}
              onChange={(text) => {
                setBudgetText(text);
                if (error?.field === "budget") setError(null);
              }}
              error={fieldError("budget")}
              placeholder={fmt.moneyTrim(0)}
            />
          </div>
          <section aria-labelledby="trip-known-costs" className="flex flex-col gap-2">
            <h2 id="trip-known-costs" className="mx-1 text-caption font-semibold text-muted">
              {t_.knownCostsStep}
            </h2>
            {costs.length > 0 ? (
              <Card padding="list">
                <ul aria-label={t_.knownCosts} className="divide-y divide-border-line">
                  {costs.map((c, i) => {
                    const look = costLook(c.name);
                    const row = (
                      <PlanRow
                        icon={<IconCircle icon={look.icon} tone={look.tone} />}
                        title={c.name}
                        amount={fmt.moneyTrim(price(c))}
                        detail={detail(c)}
                        detailEnd={detailEnd(c)}
                      />
                    );
                    return (
                      <li key={c.id ?? `${c.name}-${i}`}>
                        {c.booked ? (
                          row
                        ) : (
                          <button type="button" onClick={() => setBooking(i)} aria-label={`${c.name} ${fmt.moneyTrim(price(c))}, ${t_.estimate}. ${t_.markBooked}`} className={`w-full text-left ${focusRing}`}>
                            {row}
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </Card>
            ) : null}
            <button type="button" onClick={() => setSheet("cost")} className={`flex min-h-icon-button items-center gap-1.5 self-start px-1 text-label font-semibold text-accent-fg ${focusRing}`}>
              <Icon name="plus" size="sm" />
              {t_.addCost}
            </button>
          </section>
          {plan ? (
            <section aria-labelledby="trip-spending-step" className="flex flex-col gap-2">
              <h2 id="trip-spending-step" className="mx-1 text-caption font-semibold text-muted">
                {t_.spendingStep}
              </h2>
              <Card layout="flex flex-col gap-1">
                <span className="text-caption text-muted">{during ? t_.spendingLeftTitle : t_.spendingMoney}</span>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-display font-semibold tabular-nums">{during ? fmt.money(plan.leftPence) : fmt.moneyTrim(plan.spendingPence)}</span>
                  <span className="text-row font-semibold text-accent-fg tabular-nums">{t_.aDay(during ? fmt.money(plan.perDayPence) : fmt.moneyWhole(plan.perDayPence))}</span>
                </div>
                {gain ? (
                  // H1-13: the gain in a positive chip, in the sum line's place.
                  <p className="flex items-center gap-1.5 text-caption text-muted">
                    <Chip size="read" tone="positive">
                      +{fmt.moneyTrim(gain.gainPence)}
                    </Chip>
                    <span className="min-w-0">{t_.fromBookedLess(gain.was.name)}</span>
                  </p>
                ) : (
                  <p className="text-caption text-muted">
                    {during
                      ? t_.spendingSumLeft(fmt.moneyTrim(budgetPence ?? 0), fmt.moneyTrim(known), namesText, fmt.money(spentPence), plan.daysLeft)
                      : t_.spendingSum(fmt.moneyTrim(budgetPence ?? 0), fmt.moneyTrim(known), plan.days)}
                  </p>
                )}
              </Card>
            </section>
          ) : null}
        </>
      ) : null}

      <div ref={footerRef} className="fixed inset-x-0 bottom-0 z-30 mx-auto flex w-full max-w-phone flex-col gap-3 bg-bg px-4 pt-3 pb-safe">
        {gain ? (
          <Toast
            key={gain.n}
            position="inline"
            message={t_.costLess(gain.was.name, fmt.moneyTrim(gain.gainPence)).text}
            bold={t_.costLess(gain.was.name, fmt.moneyTrim(gain.gainPence)).bold}
            onUndo={() => {
              const { index, was } = gain;
              setDraft((all) => all.map((c, i) => (i === index ? was : c)));
              setGain(null);
            }}
            onClose={() => setGain(null)}
          />
        ) : null}
        <Button size="bottom" variant="primary" type="submit" disabled={!ready || saving}>
          {saving ? m.common.saving : submitLabel}
        </Button>
      </div>

      <TripFlagSheet
        open={sheet === "flag"}
        name={values.name}
        value={flag}
        recent={recentFlags}
        onPick={(f) => {
          setPickedFlag(f);
          setSheet(null);
        }}
        onClose={() => setSheet(null)}
      />
      <DateRangeSheet
        title={t_.tripDates}
        open={sheet === "dates"}
        onClose={() => {
          setPickedStart(null);
          setSheet(null);
        }}
        start={pickedStart ?? (isIsoDate(values.startDate) ? values.startDate : null)}
        end={pickedStart ? null : isIsoDate(values.endDate) ? values.endDate : null}
        month={firstMonth}
        onChange={({ start, end }) => {
          if (!start || !end) return setPickedStart(start);
          setPickedStart(null);
          setValues((v) => ({ ...v, startDate: start, endDate: end }));
          // New dates: the draft stops are cut to them, and any wholly outside go, said in a line that
          // each change of dates redoes (H3-15). Create then saves the dates shown.
          const { kept, dropped } = clipStops(stops, start, end);
          setStops(kept);
          setStopsOff(dropped.map((d) => d.place));
          if (error?.field === "startDate" || error?.field === "endDate") setError(null);
        }}
      />
      {sheet === "stop" ? (
        <StopSheet stops={stops.map((st, i) => ({ ...st, id: String(i) }))} firstMonth={firstMonth} busy={saving} onSave={addStop} onClose={() => setSheet(null)} />
      ) : null}
      <TripCostSheet
        open={sheet === "cost"}
        onClose={() => setSheet(null)}
        onSave={addCost}
        effect={
          plan
            ? (pence) => {
                const after = withCost(null, { name: "", plannedPence: pence, paidPence: null, booked: false });
                const tip = during
                  ? m.tripView.costTipDuring(fmt.moneyTrim(plan.leftPence), fmt.moneyTrim(after.leftPence), fmt.moneyTrim(plan.perDayPence), fmt.moneyTrim(after.perDayPence), plan.daysLeft)
                  : m.tripView.costTipBefore(fmt.moneyTrim(plan.spendingPence), fmt.moneyTrim(after.spendingPence), fmt.moneyWhole(after.perDayPence));
                return <Emphasis text={tip.text} bold={tip.bold} />;
              }
            : undefined
        }
      />
      {booking !== null && costs[booking] ? (
        <TripBookSheet
          open
          name={costs[booking].name}
          estimatePence={costs[booking].plannedPence}
          onClose={() => setBooking(null)}
          onSave={(paid) => markBooked(booking, paid)}
          effect={(paid) => withCost(booking, { ...costs[booking], booked: true, paidPence: paid })}
        />
      ) : null}
    </form>
  );
}
