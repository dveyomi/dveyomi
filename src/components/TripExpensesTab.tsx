"use client";

import { useI18n } from "@/i18n/client";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { Button, Card, CategoryPill, EmptyState, FormError, IconCircle, ListRow } from "@/components/ds";
import { shortTripRange, summariseTrip, type IsoDate } from "@/lib/calc";
import { categorySeries } from "./categoryIcon";
import type { Trip, TripTxn } from "@/lib/data/trips";
import type { Kind } from "@/lib/validation/budgetEdit";
import { CategoryBreakdown } from "./Analytics";
import { CategoryLooksProvider, useCategoryLook } from "./CategoryLooks";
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

  const errorNote = error ? <FormError>{error}</FormError> : null;

  const takenOut =
    removed.length > 0 ? (
      <section aria-labelledby={ids.removed} className="flex flex-col gap-2">
        <h2 id={ids.removed} className="px-1 text-heading font-semibold">
          {t_.takenOut}
        </h2>
        <Card padding="list">
          <ul className="divide-y divide-border-line">
            {removed.map((t) => (
              <li key={t.id}>
                <ListRow
                  icon={<RemovedIcon categoryId={t.categoryId} />}
                  href={editHref(t.id, returnTo)}
                  title={t.name}
                  detail={`${fmt.shortDate(t.date)} · ${expenseSubtitle(m, t, locale)}`}
                  amount={fmt.money(t.amountPence)}
                  trailing={
                    <Button size="card" variant="tonal" onClick={() => addBack(t.id)} disabled={busy}>
                      {t_.addBack}
                      <span className="sr-only">{t.name}</span>
                    </Button>
                  }
                />
              </li>
            ))}
          </ul>
        </Card>
      </section>
    ) : null;

  if (txns.length === 0)
    return (
      <div className="flex flex-col gap-4">
        {errorNote}
        <KeptExpenseToast today={today} />
        <Card>
          <EmptyState
            icon="receipt"
            title={t_.noExpensesTitle}
            body={t_.noExpensesBody(shortTripRange(trip.startDate, trip.endDate, locale))}
            action={{ label: t_.addExpense, href: addHref }}
          >
            {null}
          </EmptyState>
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
        <section aria-labelledby={ids.where}>
          <CategoryBreakdown
            summary={summary}
            names={names}
            caption={t_.spentOnTrip}
            colours={colours}
            kinds={kinds}
            counts={counts}
            header={
              <h2 id={ids.where} className="text-heading font-semibold">
                {t_.whereItWent}
              </h2>
            }
          />
        </section>

        <div role="group" aria-label={t_.filterLabel} className="flex flex-wrap gap-2">
          {filters.map((f) => (
            <CategoryPill key={f.value} name={f.label} colour="brand" selected={paid === f.value} onClick={() => setPaid(f.value)} />
          ))}
        </div>

        <section aria-label={t_.expenses}>
          <Card padding="list">
            {shown.length > 0 ? (
              <TransactionList txns={shown} dayTotals={dayTotals} today={today} returnTo={returnTo} />
            ) : (
              <p className="py-3 text-label text-muted">{t_.noCardOrCash}</p>
            )}
          </Card>
        </section>

        {takenOut}
      </div>
    </CategoryLooksProvider>
  );
}

function RemovedIcon({ categoryId }: { categoryId: string }) {
  const look = useCategoryLook(categoryId);
  return <IconCircle icon={look?.icon ?? "tag"} tone={look?.series ?? "other"} />;
}
