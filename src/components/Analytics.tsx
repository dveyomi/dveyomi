"use client";

import { useI18n } from "@/i18n/client";
import { useId, useState, type ReactNode } from "react";
import { Card, Donut, EmptyState, Icon, IconCircle, ListCard, ListRow, Money, ProgressBar, Skeleton, Tip, focusRing, type Series } from "@/components/ds";
import { foldCategories, needsWants, type CategoryChange, type CategorySource, type ExpensesSummary, type NeedsWantsSide } from "@/lib/calc";
import type { Kind } from "@/lib/validation/budgetEdit";
import { useCategoryLook } from "./CategoryLooks";
import { ExpenseRowsCard } from "./ExpensesLoading";
import { PeriodFigures } from "./PeriodFigures";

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
  /**
   * Expenses' Analytics (B7e, B7f): under the total, its change since last ("£361.10 more than last") and
   * "Compared with …" under the ring; each row's share on its second line and its change under the amount.
   * Null parts are left out (a first budget has no comparison).
   */
  comparison?: { total: string | null; against: string | null; changes: Map<string, CategoryChange> | null };
  /** Where each category's money came from when not all of it was the budget's (B7e line 2). */
  sources?: Map<string, CategorySource>;
  /** The Categories card's header button, "Everything ⌄" (B7e): it opens Count spending from (B7g). */
  scope?: { label: string; onOpen: () => void };
  /** Another period is loading: these figures are the last one's. */
  loading?: boolean;
};

type SliceView = { key: string; categoryId: string | null; label: string; pence: number; percent: number; series: Series };

/**
 * The chart card and the category list (B7a, B8, B11): the ring with the total and, under it, the change
 * since last budget (B7e) or, with nothing to compare, how many categories;
 * then each category's icon, name, expense count, amount and share, largest first, each in its own
 * colour. Tapping a row or a slice focuses it (B8): its slice grows, the rest fade, and the ring's
 * centre shows its icon, name, amount and share. Tapping it again goes back to the total.
 */
export function CategoryBreakdown({ summary, names, caption, colours, counts, header, addHref, comparison, sources, scope, loading = false }: CategoryBreakdownProps) {
  const { m, fmt } = useI18n();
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
      <Card label={o.byCategory} layout="flex flex-col items-center gap-3">
        {header ? <div className="w-full">{header}</div> : null}
        <PeriodFigures loading={loading} skeleton={<RingSkeleton />} layout="flex flex-col items-center gap-3">
          <Donut label={o.byCategory} slices={slices} selected={focus?.key ?? null} onSelect={pick}>
            {focus ? (
              <FocusCentre slice={focus} share={o.shareOfSpending(focus.percent)} />
            ) : (
              <>
                <span className="text-caption text-muted">{caption}</span>
                <Money pence={summary.totalPence} size="fitRing" />
                {comparison ? (
                  comparison.total ? <span className="text-caption text-muted">{comparison.total}</span> : null
                ) : summary.categories.length > 0 ? (
                  <span className="text-caption text-muted">{o.categoryCount(summary.categories.length)}</span>
                ) : null}
              </>
            )}
          </Donut>
          {comparison?.against ? <span className="text-caption text-muted">{comparison.against}</span> : null}
        </PeriodFigures>
      </Card>
      <PeriodFigures loading={loading} skeleton={<ExpenseRowsCard />}>
        {slices.length === 0 ? (
          <ListCard startsWith="row">
            <EmptyState icon="pie" title={o.nothingSpentTitle} body={o.nothingSpentBody} action={addHref ? { label: o.addExpense, href: addHref } : undefined} />
          </ListCard>
        ) : (
          <Card labelledBy={listId} padding="list">
            {comparison ? (
              <div className="flex min-h-icon-button items-center justify-between gap-3 pt-2">
                <h2 id={listId} className="text-row font-semibold">
                  {o.categories}
                </h2>
                {scope ? (
                  <button
                    type="button"
                    aria-haspopup="dialog"
                    onClick={scope.onOpen}
                    className={`inline-flex min-h-icon-button items-center gap-1 text-row font-semibold text-accent-tint-ink ${focusRing}`}
                  >
                    {scope.label}
                    <Icon name="chevron-down" size="sm" />
                  </button>
                ) : null}
              </div>
            ) : (
              <h2 id={listId} className="sr-only">
                {o.categories}
              </h2>
            )}
            <ul aria-label={o.categories}>
              {slices.map((s, i) => {
                const line = s.categoryId === null ? folded.join(", ") : counts ? o.count(counts.get(s.categoryId) ?? 0) : undefined;
                const source = s.categoryId === null ? undefined : sources?.get(s.categoryId);
                const sourceLine = !source
                  ? line
                  : source.kind === "all"
                    ? source.source.kind === "trip"
                      ? o.source.fromTrip(source.source.name)
                      : o.source.fromFund(source.source.name)
                    : source.from === "savings"
                      ? o.source.partSavings(fmt.money(source.pence))
                      : source.from === "elsewhere"
                        ? o.source.partMixed(fmt.money(source.pence))
                        : o.source.partTrip(fmt.money(source.pence), source.from.trip);
                const change = s.categoryId === null ? undefined : comparison?.changes?.get(s.categoryId);
                return (
                  <li key={s.key} className={i > 0 ? "border-t border-border" : undefined}>
                    <CategoryRow
                      slice={s}
                      detail={comparison ? o.withShare(sourceLine ?? "", s.percent) : line}
                      amountDetail={comparison ? (change ? changeText(change) : undefined) : `${s.percent}%`}
                      amountDetailTone={change?.kind === "more" ? "more" : change?.kind === "less" ? "less" : "muted"}
                      pressed={picked === s.key}
                      faded={picked !== null && picked !== s.key}
                      onPick={() => pick(s.key)}
                    />
                  </li>
                );
              })}
            </ul>
          </Card>
        )}
      </PeriodFigures>
    </>
  );

  function changeText(c: CategoryChange): string {
    return c.kind === "more" ? o.change.more(fmt.money(c.pence)) : c.kind === "less" ? o.change.less(fmt.money(c.pence)) : c.kind === "same" ? o.change.same : o.change.new;
  }
}

function RingSkeleton() {
  return (
    <div className="flex justify-center">
      <Skeleton shape="circle" height="size-59" />
    </div>
  );
}

type CategoryRowProps = {
  slice: SliceView;
  detail?: string;
  amountDetail?: string;
  amountDetailTone: "muted" | "more" | "less";
  pressed: boolean;
  faded: boolean;
  onPick: () => void;
};

function CategoryRow({ slice, detail, amountDetail, amountDetailTone, pressed, faded, onPick }: CategoryRowProps) {
  const { fmt } = useI18n();
  const look = useCategoryLook(slice.categoryId ?? "");
  return (
    <ListRow
      icon={<IconCircle icon={look?.icon ?? "tag"} tone={slice.series} />}
      title={slice.label}
      detail={detail}
      amount={fmt.money(slice.pence)}
      amountDetail={amountDetail}
      amountDetailTone={amountDetailTone}
      onClick={onPick}
      pressed={pressed}
      faded={faded}
    />
  );
}

/** The ring's centre while one category is in focus (B8): its icon, name, amount and share. */
function FocusCentre({ slice, share }: { slice: SliceView; share: string }) {
  const look = useCategoryLook(slice.categoryId ?? "");
  return (
    <>
      <span className="pb-1">
        <IconCircle icon={look?.icon ?? "tag"} tone={slice.series} />
      </span>
      <span className="max-w-full truncate text-caption text-muted">{slice.label}</span>
      <Money pence={slice.pence} size="fitRing" />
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
 * 30%), the categories in it, and a tip saying whether you're inside the guide. Two meters, not a split
 * (26 Dec): each bar is the brand gradient, and red once past its guide.
 */
export function NeedsWantsCard({ summary, kinds, names, incomePence }: NeedsWantsProps) {
  const { fmt, m } = useI18n();
  const o = m.overview;
  const headingId = useId();
  const nw = needsWants(summary.categories, kinds, incomePence);
  const over = nw.needs.over && nw.wants.over ? "both" : nw.needs.over ? "needs" : nw.wants.over ? "wants" : "none";
  const side = (label: string, s: NeedsWantsSide, first: boolean) => (
    <div className={`flex flex-col gap-2 py-3 ${first ? "" : "border-t border-border"}`}>
      <div className="flex items-baseline justify-between gap-3 text-row font-semibold">
        <h3>{label}</h3>
        <span className="tabular-nums">{fmt.money(s.pence)}</span>
      </div>
      <ProgressBar valuePercent={s.percent} size="summary" tone={s.over ? "over" : "default"} guidePercent={s.guidePercent} />
      <div className="flex justify-between gap-3 text-caption text-muted">
        <span className="min-w-0 truncate">{o.sideLine(s.percent, s.categoryIds.map((id) => names.get(id) ?? o.unknown).join(", "))}</span>
        <span className="shrink-0">{o.guideUpTo(s.guidePercent)}</span>
      </div>
    </div>
  );
  return (
    <Card labelledBy={headingId} padding="sides" layout="pt-1 pb-3.5">
      <div className="flex min-h-12 items-center justify-between gap-3">
        <h2 id={headingId} className="text-heading font-semibold">
          {o.needsAndWants}
        </h2>
        <span className="text-caption text-muted">{incomePence ? o.ofIncome(fmt.money(incomePence)) : o.ofSpent(fmt.money(summary.totalPence))}</span>
      </div>
      {side(m.expenseForm.needs, nw.needs, true)}
      {side(m.expenseForm.wants, nw.wants, false)}
      <div className="pt-1">
        <Tip tone="info" plain>{o.guideTip(over)}</Tip>
      </div>
    </Card>
  );
}
