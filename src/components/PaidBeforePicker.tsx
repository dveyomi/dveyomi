"use client";

import { useI18n } from "@/i18n/client";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { Button, Card, Checkbox, DayHeader, FormError, Icon, ScreenHeader, SearchField } from "@/components/ds";
import { addDays, type IsoDate } from "@/lib/calc";
import type { PaidBeforeChoice } from "@/lib/data/trips";
import { categoryIcon, categorySeries } from "./categoryIcon";
import { keepPaidBeforeToast } from "./paidBeforeToast";

type Props = {
  trip: { id: string; name: string; flag: string | null; startDate: IsoDate };
  choices: PaidBeforeChoice[];
  /** Every category, so each row's colour matches the rest of the app. */
  categories: { id: string; name: string; colour: string | null }[];
  add: (tripId: string, ids: string[]) => Promise<{ error?: string; added?: number }>;
};

/**
 * Paid before the trip (H4-11 to H4-14, R139): expenses already in the app from before the trip starts,
 * newest first and grouped by date, to tick and add to it. Search narrows them by name, note or category;
 * ticks stay through a search. The button stays off until something is ticked. Add a new expense opens
 * the usual form for the trip, dated the day before it starts.
 */
export function PaidBeforePicker({ trip, choices, categories, add }: Props) {
  const { m, fmt } = useI18n();
  const p = m.paidBefore;
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const here = `/expenses/trips/${trip.id}`;
  const from = fmt.dayMonth(trip.startDate);
  const series = useMemo(() => categorySeries(categories), [categories]);

  const q = query.trim().toLowerCase();
  const shown = q ? choices.filter((c) => [c.name, c.note ?? "", c.categoryName].some((s) => s.toLowerCase().includes(q))) : choices;
  const days = shown.reduce<{ date: IsoDate; rows: PaidBeforeChoice[] }[]>((acc, c) => {
    const last = acc[acc.length - 1];
    if (last?.date === c.date) last.rows.push(c);
    else acc.push({ date: c.date, rows: [c] });
    return acc;
  }, []);
  const ticked = choices.filter((c) => picked.has(c.id));
  const total = ticked.reduce((sum, c) => sum + c.amountPence, 0);

  const toggle = (id: string, on: boolean) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  function submit() {
    if (ticked.length === 0) return;
    setError(null);
    start(async () => {
      const ids = ticked.map((c) => c.id);
      const result = await add(trip.id, ids);
      if (result.error) return setError(result.error);
      keepPaidBeforeToast({ tripId: trip.id, ids, count: result.added ?? ids.length });
      router.push(here);
    });
  }

  const newHref = `/expenses/new?trip=${trip.id}&date=${addDays(trip.startDate, -1)}&returnTo=${encodeURIComponent(here)}`;

  return (
    <div className="flex min-h-dvh flex-col gap-3">
      <ScreenHeader kind="back" backHref={here} title={p.title} subtitle={p.from(trip.flag ?? "", trip.name, from)} />
      <SearchField label={p.search} value={query} onChange={setQuery} />
      <Button size="bottom" variant="tint" href={newHref} className="gap-2">
        <Icon name="plus" size="sm" />
        {p.addNew}
      </Button>
      <p className="mx-1 -mb-1 text-caption text-muted">{p.hint(from)}</p>
      {choices.length === 0 ? (
        <Card layout="flex flex-col items-center gap-1.5 py-7 text-center">
          <span className="text-body text-muted">{p.noneYet(from)}</span>
        </Card>
      ) : days.length === 0 ? (
        <Card layout="flex flex-col items-center gap-1.5 py-7 text-center">
          <span className="text-heading font-semibold">{p.noMatchTitle(query.trim())}</span>
          <span className="text-label text-muted">{p.noMatchBody}</span>
        </Card>
      ) : (
        <Card layout="flex flex-col px-4 pt-1 pb-2">
          {days.map((day) => (
            <section key={day.date}>
              <DayHeader title={fmt.shortDate(day.date)} />
              <div className="divide-y divide-border-line">
                {day.rows.map((c) => (
                  <Checkbox
                    key={c.id}
                    look="lead"
                    label={c.name}
                    line={c.note ? `${c.note} · ${c.categoryName}` : c.categoryName}
                    end={fmt.money(c.amountPence)}
                    icon={categoryIcon({ icon: c.categoryIcon, kind: c.categoryKind, name: c.categoryName })}
                    tone={series.get(c.categoryId) ?? 1}
                    checked={picked.has(c.id)}
                    onChange={(on) => toggle(c.id, on)}
                  />
                ))}
              </div>
            </section>
          ))}
        </Card>
      )}
      <FormError>{error}</FormError>
      <div className="sticky bottom-0 mt-auto bg-linear-to-b from-transparent to-bg to-30% pt-3 pb-4">
        <Button size="bottom" variant="primary" type="button" disabled={busy || ticked.length === 0} onClick={submit}>
          {busy ? p.adding : ticked.length === 0 ? p.choose : p.add(ticked.length, trip.name, fmt.money(total))}
        </Button>
      </div>
    </div>
  );
}
