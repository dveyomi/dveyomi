"use client";

import { useI18n } from "@/i18n/client";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { Button, ButtonLink, Card, ChoiceChip, EmptyState, ListRow, Money, Notice } from "@/components/ui";
import { shortTripRange, summariseTrip, type IsoDate } from "@/lib/calc";
import { categorySeries } from "./categoryIcon";
import type { Trip, TripTxn } from "@/lib/data/trips";
import type { Kind } from "@/lib/validation/budgetEdit";
import { CategoryBreakdown } from "./Analytics";
import { CategoryLooksProvider } from "./CategoryLooks";
import { editHref, expenseSubtitle, TransactionList } from "./TransactionList";
import { KeptExpenseToast } from "./KeptExpenseToast";

type Change = (txnId: string) => Promise<{ error?: string }>;
type Paid = "all" | "card" | "cash";

type TripExpensesTabProps = {
  trip: Pick<Trip, "id" | "startDate" | "endDate">;
  /** The trip's expenses (dated in it unless taken out, plus any added by hand), newest first. */
  txns: TripTxn[];
  /** Expenses dated in the trip but taken out of it by hand. */
  removed: TripTxn[];
  categories: { id: string; name: string; kind: Kind; colour: string | null; icon: string | null }[];
  today: IsoDate;
  resetToAutomatic: Change;
};

/**
 * A trip's Expenses tab (board TripExpenses): where the money went (the Analytics ring, tap a
 * category to focus it), All / Card / Cash, then the expenses by day, each opening its edit form
 * (where its Trip row takes it out of the trip or puts it back on automatic). Expenses taken out
 * are listed last, each with Add back. With none, where they'll come from (board J13).
 */
export function TripExpensesTab({ trip, txns, removed, categories, today, resetToAutomatic }: TripExpensesTabProps) {
  const { m, fmt, locale } = useI18n();
  const t_ = m.trips;
  const router = useRouter();
  const ids = { where: useId(), removed: useId() };
  const [paid, setPaid] = useState<Paid>("all");
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const returnTo = `/expenses/trips/${trip.id}`;
  const addHref = `/expenses/new?trip=${trip.id}&date=${trip.startDate}&returnTo=${encodeURIComponent(returnTo)}`;

  function addBack(txnId: string) {
    start(async () => {
      const result = await resetToAutomatic(txnId);
      setError(result.error ?? null);
      if (!result.error) router.refresh();
    });
  }

  const errorNote = error ? (
    <div role="alert">
      <Notice tone="danger">{error}</Notice>
    </div>
  ) : null;

  const takenOut =
    removed.length > 0 ? (
      <Card as="section" labelledBy={ids.removed} className="flex flex-col gap-2 px-2">
        <h2 id={ids.removed} className="px-2 text-body font-semibold text-text">
          {t_.takenOut}
        </h2>
        <ul className="flex flex-col divide-y divide-border">
          {removed.map((t) => (
            <li key={t.id} className="flex items-center gap-2 pr-2">
              <div className="min-w-0 flex-1">
                <ListRow
                  href={editHref(t.id, returnTo)}
                  title={t.name}
                  subtitle={`${fmt.shortDate(t.date)} · ${expenseSubtitle(m, t, locale)}`}
                  trailing={<Money pence={t.amountPence} />}
                />
              </div>
              <Button variant="secondary" onClick={() => addBack(t.id)} disabled={busy}>
                {t_.addBack}
                <span className="sr-only">{t.name}</span>
              </Button>
            </li>
          ))}
        </ul>
      </Card>
    ) : null;

  if (txns.length === 0)
    return (
      <div className="flex flex-col gap-4">
        {errorNote}
        <KeptExpenseToast today={today} />
        <Card>
          <EmptyState
            icon="plane"
            title={t_.noExpensesTitle}
            body={t_.noExpensesBody(shortTripRange(trip.startDate, trip.endDate, locale))}
            action={
              <ButtonLink href={addHref} variant="primary" icon="plus">
                {t_.addExpense}
              </ButtonLink>
            }
          />
        </Card>
        {takenOut}
      </div>
    );

  const summary = summariseTrip(txns, { start: trip.startDate, end: trip.endDate });
  const names = new Map(categories.map((c) => [c.id, c.name]));
  const colours = categorySeries(categories);
  const kinds = new Map(categories.map((c) => [c.id, c.kind]));
  const counts = new Map<string, number>();
  for (const t of txns) counts.set(t.categoryId, (counts.get(t.categoryId) ?? 0) + 1);
  const shown = paid === "all" ? txns : txns.filter((t) => t.paidWith === paid);
  const dayTotals = new Map<IsoDate, number>();
  for (const t of shown) dayTotals.set(t.date, (dayTotals.get(t.date) ?? 0) + t.amountPence);
  const filters: { value: Paid; label: string }[] = [
    { value: "all", label: t_.filterAll },
    { value: "card", label: t_.filterCard },
    { value: "cash", label: t_.filterCash },
  ];

  return (
    <CategoryLooksProvider categories={categories}>
      <div className="flex flex-col gap-4">
        {errorNote}
        <KeptExpenseToast today={today} />
        <section aria-labelledby={ids.where} className="flex flex-col gap-2">
          <h2 id={ids.where} className="px-1 text-heading font-semibold text-text">
            {t_.whereItWent}
          </h2>
          <CategoryBreakdown summary={summary} names={names} caption={t_.spentOnTrip} colours={colours} kinds={kinds} counts={counts} />
        </section>

        <div role="radiogroup" aria-label={t_.filterLabel} className="flex flex-wrap gap-2">
          {filters.map((f) => (
            <ChoiceChip key={f.value} role="radio" label={f.label} checked={paid === f.value} onClick={() => setPaid(f.value)} />
          ))}
        </div>

        <section aria-label={t_.expenses}>
          <Card className="px-2 py-1">
            {shown.length > 0 ? (
              <TransactionList txns={shown} dayTotals={dayTotals} today={today} returnTo={returnTo} />
            ) : (
              <p className="px-2 py-4 text-body text-muted">{t_.noCardOrCash}</p>
            )}
          </Card>
        </section>

        {takenOut}
      </div>
    </CategoryLooksProvider>
  );
}
