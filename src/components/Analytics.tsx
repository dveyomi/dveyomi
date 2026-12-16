"use client";

import { useI18n } from "@/i18n/client";
import { useId, useState, type ReactNode } from "react";
import { Donut, EmptyState, IconCircle, ListCard, ListRow, ProgressBar, Tip, type Series } from "@/components/ds";
import { foldCategories, needsWants, type ExpensesSummary, type NeedsWantsSide } from "@/lib/calc";
import type { Kind } from "@/lib/validation/budgetEdit";
import { useCategoryLook } from "./CategoryLooks";

/** The ring shows this many categories; the rest share one "Other" slice. */
const SLICES = 8;

type CategoryBreakdownProps = {
  /** The Expenses tab's or a trip's figures. */
  summary: Pick<ExpensesSummary, "totalPence" | "categories">;
  names: Map<string, string>;
  /** In the ring above the total: "Spent this budget". */
  caption: string;
  /** Each category's own colour; one missing falls back to its rank here. */
  colours?: Map<string, Series>;
  /** How many expenses each category has, under its name. */
  counts?: Map<string, number>;
  /** At the top of the chart card: the period row (B7a). */
  header?: ReactNode;
  /** With nothing spent (B11): a way to add the first expense. */
  addHref?: string;
  /** Kept for callers; Needs and wants is its own card now (NeedsWantsCard). */
  kinds?: Map<string, Kind>;
};

type SliceView = { key: string; categoryId: string | null; label: string; pence: number; percent: number; series: Series };

/**
 * The chart card and the category list (B7a, B8, B11): the ring with the total and how many categories;
 * then each category's icon, name, expense count, amount and share, largest first, each in its own
 * colour. Tapping a row or a slice focuses it (B8): its slice grows, the rest fade, and the ring's
 * centre shows its icon, name, amount and share. Tapping it again goes back to the total.
 */
export function CategoryBreakdown({ summary, names, caption, colours, counts, header, addHref }: CategoryBreakdownProps) {
  const { fmt, m } = useI18n();
  const o = m.overview;
  const listId = useId();
  const nameOf = (id: string) => names.get(id) ?? o.unknown;
  const folded = summary.categories.slice(SLICES).map((c) => nameOf(c.categoryId));
  const slices: SliceView[] = foldCategories(summary.categories, SLICES, summary.totalPence).map((s, i) => ({
    key: s.categoryId ?? "other",
    categoryId: s.categoryId,
    label: s.categoryId === null ? o.other : nameOf(s.categoryId),
    pence: s.pence,
    percent: s.percent,
    series: s.categoryId === null ? "other" : (colours?.get(s.categoryId) ?? (((i % 8) + 1) as Series)),
  }));
  const [picked, setPicked] = useState<string | null>(null);
  const focus = slices.find((s) => s.key === picked) ?? null;
  const pick = (key: string) => setPicked(picked === key ? null : key);

  return (
    <>
      <section aria-label={o.byCategory} className="flex flex-col items-center gap-3 rounded-lg bg-card p-4 shadow-card">
        {header ? <div className="w-full">{header}</div> : null}
        <Donut label={o.byCategory} slices={slices} selected={focus?.key ?? null} onSelect={pick}>
          {focus ? (
            <FocusCentre slice={focus} share={o.shareOfSpending(focus.percent)} />
          ) : (
            <>
              <span className="text-caption text-muted">{caption}</span>
              <span className="text-ring font-semibold tracking-tight tabular-nums">{fmt.money(summary.totalPence)}</span>
              {summary.categories.length > 0 ? <span className="text-caption text-muted">{o.categoryCount(summary.categories.length)}</span> : null}
            </>
          )}
        </Donut>
      </section>
      {slices.length === 0 ? (
        <ListCard startsWith="row">
          <EmptyState icon="pie" title={o.nothingSpentTitle} body={o.nothingSpentBody} action={addHref ? { label: o.addExpense, href: addHref } : undefined} />
        </ListCard>
      ) : (
        <section aria-labelledby={listId} className="rounded-lg bg-card px-4 py-1 shadow-card">
          <h2 id={listId} className="sr-only">
            {o.categories}
          </h2>
          <ul aria-label={o.categories}>
            {slices.map((s, i) => (
              <li key={s.key} className={i > 0 ? "border-t border-border" : undefined}>
                <CategoryRow
                  slice={s}
                  detail={s.categoryId === null ? folded.join(", ") : counts ? o.count(counts.get(s.categoryId) ?? 0) : undefined}
                  pressed={picked === s.key}
                  faded={picked !== null && picked !== s.key}
                  onPick={() => pick(s.key)}
                />
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

function CategoryRow({ slice, detail, pressed, faded, onPick }: { slice: SliceView; detail?: string; pressed: boolean; faded: boolean; onPick: () => void }) {
  const { fmt } = useI18n();
  const look = useCategoryLook(slice.categoryId ?? "");
  return (
    <ListRow
      icon={<IconCircle icon={look?.icon ?? "tag"} tone={slice.series} />}
      title={slice.label}
      detail={detail}
      amount={fmt.money(slice.pence)}
      amountDetail={`${slice.percent}%`}
      onClick={onPick}
      pressed={pressed}
      faded={faded}
    />
  );
}

/** The ring's centre while one category is in focus (B8): its icon, name, amount and share. */
function FocusCentre({ slice, share }: { slice: SliceView; share: string }) {
  const { fmt } = useI18n();
  const look = useCategoryLook(slice.categoryId ?? "");
  return (
    <>
      <span className="pb-1">
        <IconCircle icon={look?.icon ?? "tag"} tone={slice.series} />
      </span>
      <span className="max-w-full truncate text-caption text-muted">{slice.label}</span>
      <span className="text-ring font-semibold tracking-tight tabular-nums">{fmt.money(slice.pence)}</span>
      <span className="text-caption text-muted">{share}</span>
    </>
  );
}

type NeedsWantsProps = {
  summary: Pick<ExpensesSummary, "totalPence" | "categories">;
  kinds: Map<string, Kind>;
  names: Map<string, string>;
  /** The budget's income; null for a calendar month, measured against what was spent. */
  incomePence: number | null;
};

/**
 * Needs and wants (B7a): each side's spend, its share of income with the common guide's marker (50%,
 * 30%), the categories in it, and a tip saying whether you're inside the guide.
 */
export function NeedsWantsCard({ summary, kinds, names, incomePence }: NeedsWantsProps) {
  const { fmt, m } = useI18n();
  const o = m.overview;
  const headingId = useId();
  const nw = needsWants(summary.categories, kinds, incomePence);
  const over = nw.needs.over && nw.wants.over ? "both" : nw.needs.over ? "needs" : nw.wants.over ? "wants" : "none";
  const side = (label: string, s: NeedsWantsSide, tone: "needs" | "wants", first: boolean) => (
    <div className={`flex flex-col gap-2 py-3 ${first ? "" : "border-t border-border"}`}>
      <div className="flex items-baseline justify-between gap-3 text-row font-semibold">
        <h3>{label}</h3>
        <span className="tabular-nums">{fmt.money(s.pence)}</span>
      </div>
      <ProgressBar valuePercent={s.percent} size="summary" tone={tone} guidePercent={s.guidePercent} />
      <div className="flex justify-between gap-3 text-caption text-muted">
        <span className="min-w-0 truncate">{o.sideLine(s.percent, s.categoryIds.map((id) => names.get(id) ?? o.unknown).join(", "))}</span>
        <span className="shrink-0">{o.guideUpTo(s.guidePercent)}</span>
      </div>
    </div>
  );
  return (
    <section aria-labelledby={headingId} className="rounded-lg bg-card px-4 pt-1 pb-3.5 shadow-card">
      <div className="flex min-h-12 items-center justify-between gap-3">
        <h2 id={headingId} className="text-heading font-semibold">
          {o.needsAndWants}
        </h2>
        <span className="text-caption text-muted">{incomePence ? o.ofIncome(fmt.money(incomePence)) : o.ofSpent(fmt.money(summary.totalPence))}</span>
      </div>
      {side(m.expenseForm.needs, nw.needs, "needs", true)}
      {side(m.expenseForm.wants, nw.wants, "wants", false)}
      <div className="pt-1">
        <Tip tone="info">{o.guideTip(over)}</Tip>
      </div>
    </section>
  );
}
