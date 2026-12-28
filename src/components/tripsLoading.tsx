"use client";

import { AmountHero, Button, Card, FlagCircle, Icon, ListCard, PickerRow, RowInput, SearchField, Skeleton, SkeletonForm, Switch } from "@/components/ds";
import { useI18n } from "@/i18n/client";
import { flagFor, formatTripRange } from "@/lib/calc";
import { formFacts } from "@/lib/formFacts";
import { openedRow } from "@/lib/openedRow";
import { AmountLoading, RowLoading } from "./formLoading";
import { BLANK, FromAddress, ListLoading, LoadingScreen, RowsLoading, idAfter } from "./loadingParts";
import { NewTripForm } from "./TripEditor";
import { TripsOverview } from "./TripsOverview";

/** Trips' own screens while they load (R111), from the trips the app's frame knows. */

const nothing = () => {};
const trips = () => formFacts()?.trips ?? [];
const tripAt = (path: string) => trips().find((t) => t.id === idAfter(path, "trips"));

/** The Trips list: its groups and names are real, what each has spent is a shape. */
export function TripsLoading() {
  const { m } = useI18n();
  const t_ = m.trips;
  const facts = formFacts();
  if (facts && facts.trips.length === 0)
    return (
      <SkeletonForm>
        <TripsOverview today={facts.today} now={[]} coming={[]} past={[]} facts={{}} averagePence={null} />
      </SkeletonForm>
    );
  const today = facts?.today ?? "";
  const groups = [
    { label: t_.now, list: trips().filter((t) => t.startDate <= today && today <= t.endDate) },
    { label: t_.comingUp, list: trips().filter((t) => t.startDate > today).toReversed() },
    { label: t_.past, list: trips().filter((t) => t.endDate < today) },
  ].filter((g) => g.list.length > 0);
  return (
    <SkeletonForm>
      {groups.map((g, i) => (
        <section key={g.label} className="flex flex-col gap-2">
          <div className="mx-1 flex min-h-icon-button items-center justify-between gap-3">
            <h2 className="text-row font-semibold">{g.label}</h2>
            {i === 0 ? <span className="text-label font-semibold whitespace-nowrap text-accent-fg">{t_.addTrip}</span> : null}
          </div>
          <ListCard startsWith="row">
            {g.list.map((t) => (
              <div key={t.id} className="flex min-h-row items-center gap-3 border-b border-border py-2 last:border-b-0">
                <FlagCircle flag={t.flag ?? flagFor(t.name)} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-row font-medium">{t.name}</span>
                  <span className="flex items-center text-caption">
                    {BLANK}
                    <Skeleton shape="line" width="w-40" height="h-3" />
                  </span>
                  {/* Now's line, "Day 6 of 26 · £285 spent", wraps beside "£285 today". */}
                  {g.label === t_.now ? <span className="text-caption">{BLANK}</span> : null}
                </span>
                <Skeleton shape="line" width="w-14" height="h-3.5" />
              </div>
            ))}
          </ListCard>
        </section>
      ))}
      {groups.length === 0 ? <ListLoading n={3} /> : null}
    </SkeletonForm>
  );
}

/** New trip: the form itself, which only waits for the flags of your other trips. The page draws its header. */
export function NewTripLoading() {
  return (
    <SkeletonForm>
      <FromAddress
        draw={(_, query) => (
          <NewTripForm
            initial={{ name: "", place: query.get("place") ?? "", startDate: query.get("start") ?? "", endDate: query.get("end") ?? "" }}
            today={formFacts()?.today ?? "2026-01-01"}
            recentFlags={[]}
          />
        )}
      />
    </SkeletonForm>
  );
}

/** Edit trip (H4-10): its name, dates and budget are known; its costs are not. */
export function EditTripLoading() {
  const { m, fmt, locale } = useI18n();
  const t_ = m.trips;
  const draw = (path: string, query: URLSearchParams) => {
    const trip = tripAt(path);
    const budgetOn = Boolean(trip?.budgetPence) || query.get("budget") === "1";
    const flag = trip ? (trip.flag ?? flagFor(trip.name)) : null;
    return (
      <>
        {trip ? (
          <RowInput
            label={t_.name}
            value={trip.name}
            readOnly
            end={
              <span className="flex h-9 min-w-13 shrink-0 items-center justify-center gap-0.5 rounded-cell bg-card-raised px-2 text-muted">
                {flag ? <span className="text-title leading-none">{flag}</span> : <Icon name="plane" size="sm" />}
                <Icon name="chevron-down" size="xs" />
              </span>
            }
          />
        ) : (
          <RowLoading icon="plane" label={t_.name} />
        )}
        <p className="mx-1 -mt-2.5 text-caption text-muted">{t_.flagHint}</p>
        {trip ? <PickerRow label={t_.dates} value={formatTripRange(trip.startDate, trip.endDate, locale)} onOpen={nothing} /> : <RowLoading icon="calendar" label={t_.dates} />}
        <p className="mx-1 -mt-2.5 text-caption text-muted">{t_.datesNote}</p>
        <div className="flex min-h-picker items-center gap-3 rounded-field border border-border-field bg-card py-1.5 pr-3 pl-3.5">
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-row">{t_.setBudget}</span>
            <span className="text-caption text-muted">{budgetOn ? t_.budgetOnLine : t_.setBudgetHint}</span>
          </span>
          <Switch label={t_.setBudget} checked={budgetOn} onChange={nothing} />
        </div>
        {budgetOn ? (
          <>
            <div className="flex flex-col items-center pt-2 text-center">
              <span className="text-caption text-muted">{t_.budgetLabel}</span>
              {trip ? <AmountHero label={t_.budgetLabel} size="form" value={trip.budgetPence ? fmt.inputText(trip.budgetPence) : ""} placeholder={fmt.moneyTrim(0)} onChange={nothing} /> : <AmountLoading size="form" />}
            </div>
            <ListLoading n={2} icon={false} />
          </>
        ) : null}
        <div className="fixed inset-x-0 bottom-0 z-30 mx-auto flex w-full max-w-phone flex-col gap-3 bg-bg px-4 pt-3 pb-safe">
          <Button size="bottom" variant="primary" disabled>
            {m.category.saveChanges}
          </Button>
        </div>
      </>
    );
  };
  return (
    <SkeletonForm>
      <FromAddress draw={draw} />
    </SkeletonForm>
  );
}

/** Paid before the trip (H4-11): everything but the expenses to pick from. */
export function PaidBeforeLoading() {
  const { m, fmt } = useI18n();
  const p = m.paidBefore;
  return (
    <FromAddress
      draw={(path) => {
        const trip = tripAt(path);
        const from = trip ? fmt.dayMonth(trip.startDate) : null;
        return (
          <LoadingScreen
            kind="back"
            tight
            room="min-h-dvh"
            title={p.title}
            subtitle={trip && from ? p.from(trip.flag ?? flagFor(trip.name) ?? "", trip.name, from) : BLANK}
            backHref={`/expenses/trips/${idAfter(path, "trips")}`}
          >
            <SearchField label={p.search} value="" onChange={nothing} />
            <Button size="bottom" variant="tint" className="gap-2" disabled>
              <Icon name="plus" size="sm" />
              {p.addNew}
            </Button>
            <p className="mx-1 -mb-1 text-caption text-muted">{from ? p.hint(from) : BLANK}</p>
            <Card layout="flex flex-col px-4 pt-1 pb-2">
              <RowsLoading n={4} />
            </Card>
            <div className="sticky bottom-0 mt-auto pt-3 pb-4">
              <Button size="bottom" variant="primary" disabled>
                {p.choose}
              </Button>
            </div>
          </LoadingScreen>
        );
      }}
    />
  );
}

/** One stop's spending (H3-18): its name and dates from the row, its figures as shapes. */
export function StopLoading() {
  const { m } = useI18n();
  const t_ = m.trips;
  return (
    <FromAddress
      draw={(path) => {
        const trip = tripAt(path);
        const row = openedRow(path);
        const flag = trip ? (trip.flag ?? flagFor(trip.name)) : null;
        return (
          <LoadingScreen kind="back" title={row?.name ?? BLANK} backHref={`/expenses/trips/${idAfter(path, "trips")}`}>
            <p className="-mt-3 text-center text-label text-muted">{row && trip ? `${row.dateLabel} · ${t_.stopPartOfLower(flag ? `${flag} ${trip.name}` : trip.name)}` : BLANK}</p>
            <Card layout="flex flex-col gap-1">
              <span className="text-label text-muted">{t_.stopSpent}</span>
              <span className="flex items-center text-amount font-semibold tracking-tight">
                {BLANK}
                <Skeleton shape="block" width="w-36" height="h-8.5" radius="field" />
              </span>
              <span className="flex items-center text-body">
                {BLANK}
                <Skeleton shape="line" width="w-40" height="h-3.5" />
              </span>
            </Card>
            <ListLoading n={3} icon={false} />
            <Button size="bottom" variant="text" disabled>
              {t_.removeStop}
            </Button>
          </LoadingScreen>
        );
      }}
    />
  );
}
