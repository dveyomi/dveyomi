"use client";

import { useI18n } from "@/i18n/client";
import { useId, useState } from "react";
import {
  Card,
  Donut,
  EmptyState,
  Money,
  SeriesSwatch,
  type Series,
} from "@/components/ui";
import {
  foldCategories,
  type Comparison,
  type ExpensesSummary,
} from "@/lib/calc";
import type { Kind } from "@/lib/validation/budgetEdit";
import { focusRing } from "@/components/ui/focus";
import { CategoryAvatar, useCategoryLook } from "./CategoryLooks";

/** The donut shows this many categories; the rest share one "Other" slice. */
const SLICES = 8;

type CategoryBreakdownProps = {
  /** The Expenses tab's or a trip's figures. */
  summary: Pick<ExpensesSummary, "totalPence" | "categories">;
  names: Map<string, string>;
  /** Above the total in the ring, e.g. "Spent in November". */
  caption: string;
  /** Each category's own colour; one missing falls back to its rank here. */
  colours?: Map<string, Series>;
  /** Need or want per category: with it, a Needs vs Wants bar sits under the ring. */
  kinds?: Map<string, Kind>;
  /** How many expenses each category has, shown under its name. */
  counts?: Map<string, number>;
};

/**
 * Donut and category list (§5.6), as two cards: the ring with the total (and
 * Needs vs Wants), then each category's icon, spend and share, largest first.
 * Each category keeps its own colour. Tapping a row focuses that category:
 * its slice thickens, the rest fade, and the ring's centre shows its name,
 * amount and share. Tapping it again goes back to the total.
 */
export function CategoryBreakdown({
  summary,
  names,
  caption,
  colours,
  kinds,
  counts,
}: CategoryBreakdownProps) {
  const { fmt, m } = useI18n();
  const o = m.overview;
  const nameOf = (id: string) => names.get(id) ?? o.unknown;
  const folded = summary.categories
    .slice(SLICES)
    .map((c) => nameOf(c.categoryId));
  const slices = foldCategories(
    summary.categories,
    SLICES,
    summary.totalPence,
  ).map((s, i) => ({
    key: s.categoryId ?? "other",
    categoryId: s.categoryId,
    label: s.categoryId === null ? o.other : nameOf(s.categoryId),
    pence: s.pence,
    percent: s.percent,
    series:
      s.categoryId === null
        ? ("other" as const)
        : (colours?.get(s.categoryId) ?? ((i + 1) as Series)),
  }));
  const needs = kinds
    ? summary.categories
        .filter((c) => kinds.get(c.categoryId) === "need")
        .reduce((n, c) => n + c.pence, 0)
    : 0;
  const wants = summary.totalPence - needs;
  const needsShare =
    summary.totalPence === 0
      ? 0
      : Math.round((needs / summary.totalPence) * 100);
  const [picked, setPicked] = useState<string | null>(null);
  const focus = slices.find((s) => s.key === picked) ?? null;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-4 rounded-lg bg-card px-4 py-5">
        <Donut
          label={o.byCategory}
          slices={slices}
          selected={focus?.key ?? null}
          onSelect={(key) => setPicked(picked === key ? null : key)}
        >
          {focus ? (
            <FocusCentre
              slice={focus}
              share={o.shareOfSpending(focus.percent)}
            />
          ) : (
            <>
              <span className="text-caption leading-tight text-muted">
                {caption}
              </span>
              <span className="text-total font-bold tracking-tight">
                <Money pence={summary.totalPence} size="fit" />
              </span>
              <span className="text-caption text-muted">
                {o.categoryCount(summary.categories.length)}
              </span>
            </>
          )}
        </Donut>
        {kinds && summary.totalPence > 0 ? (
          <div className="flex flex-col gap-1.5">
            <div className="flex justify-between gap-3 text-caption text-muted">
              <span>
                <b className="font-semibold text-text">{m.expenseForm.needs}</b>{" "}
                {fmt.money(needs)} · {needsShare}%
              </span>
              <span>
                <b className="font-semibold text-text">{m.expenseForm.wants}</b>{" "}
                {fmt.money(wants)} · {100 - needsShare}%
              </span>
            </div>
            <div
              role="img"
              aria-label={o.needsWants(
                fmt.money(needs),
                needsShare,
                fmt.money(wants),
                100 - needsShare,
              )}
              className="h-2 overflow-hidden rounded-pill bg-track"
            >
              <div
                className="h-full rounded-pill bg-text"
                style={{ width: `${needsShare}%` }}
              />
            </div>
          </div>
        ) : null}
      </div>
      {slices.length === 0 ? (
        <p className="rounded-lg bg-card px-4 py-5 text-body text-muted">
          {o.noCategories}
        </p>
      ) : (
        <ul aria-label={o.categories} className="rounded-lg bg-card px-4 py-1">
          {slices.map((s, i) => (
            <BreakdownRow
              key={s.key}
              first={i === 0}
              slice={s}
              pressed={picked === s.key}
              faded={picked !== null && picked !== s.key}
              onPick={() => setPicked(picked === s.key ? null : s.key)}
              detail={
                s.categoryId === null
                  ? folded.join(", ")
                  : counts
                    ? o.count(counts.get(s.categoryId) ?? 0)
                    : null
              }
            />
          ))}
        </ul>
      )}
    </div>
  );
}

type SliceView = {
  categoryId: string | null;
  label: string;
  pence: number;
  percent: number;
  series: Series | "other";
};

/** The ring's centre while one category is in focus: its icon, name, amount and share. */
function FocusCentre({ slice, share }: { slice: SliceView; share: string }) {
  const look = useCategoryLook(slice.categoryId ?? "");
  // A circle narrows towards the top and bottom: the icon and share line are short, the name takes one truncated line.
  return (
    <>
      {look ? (
        <CategoryAvatar look={{ ...look, series: slice.series }} size="sm" />
      ) : null}
      <span className="max-w-[85%] truncate text-caption leading-tight text-muted">
        {slice.label}
      </span>
      <span className="text-title font-bold tracking-tight">
        <Money pence={slice.pence} size="fitTitle" />
      </span>
      <span className="text-micro text-muted">{share}</span>
    </>
  );
}

function BreakdownRow({
  slice,
  detail,
  first,
  pressed,
  faded,
  onPick,
}: {
  slice: SliceView;
  detail: string | null;
  first: boolean;
  pressed: boolean;
  faded: boolean;
  onPick: () => void;
}) {
  const look = useCategoryLook(slice.categoryId ?? "");
  return (
    <li
      className={`${first ? "" : "border-t border-border"} transition-opacity duration-200 motion-reduce:transition-none ${faded ? "opacity-40" : ""}`}
    >
      <button
        type="button"
        aria-pressed={pressed}
        onClick={onPick}
        className={`flex min-h-16 w-full items-center gap-3 rounded-sm py-2.5 text-left ${focusRing}`}
      >
        {look ? (
          <CategoryAvatar look={{ ...look, series: slice.series }} />
        ) : (
          <span className="flex size-10 shrink-0 items-center justify-center">
            <SeriesSwatch series={slice.series} />
          </span>
        )}
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-row font-medium text-text">
            {slice.label}
          </span>
          {detail ? (
            <span className="truncate text-caption text-muted">{detail}</span>
          ) : null}
        </span>
        <span className="flex flex-col items-end">
          <span className="text-row font-semibold text-text">
            <Money pence={slice.pence} />
          </span>
          <span className="text-caption text-muted">{slice.percent}%</span>
        </span>
      </button>
    </li>
  );
}

/** "+12.5%", "-8%"; a rounded -0 reads "0%". */
function percentText(pct: number): string {
  if (pct === 0) return "0%";
  return `${pct > 0 ? "+" : ""}${pct}%`;
}

const tones = {
  up: "text-danger-fg",
  down: "text-positive-fg",
  same: "text-text",
} as const;

type ComparisonCardProps = {
  comparison: Comparison | null;
  /** True while today is inside the window: the comparison counts the same elapsed days. */
  inProgress: boolean;
  /** Calendar months compare with "last month", budget periods with "last period". */
  unit: "month" | "period";
  /** The window is still ahead of today: "This month hasn't started yet". */
  upcoming: boolean;
};

/**
 * Month-on-month comparison (§8): money and percentage difference in neutral
 * words. More spending is drawn in the danger tone, less in the positive tone,
 * the same in plain text. With no previous expenses it says so instead.
 */
export function ComparisonCard({
  comparison,
  inProgress,
  unit,
  upcoming,
}: ComparisonCardProps) {
  const { m, fmt } = useI18n();
  const o = m.overview;
  const headingId = useId();
  return (
    <section aria-labelledby={headingId}>
      <Card className="flex flex-col gap-2">
        <h2 id={headingId} className="text-caption font-semibold text-muted">
          {o.comparedWith[unit]}
        </h2>
        {upcoming ? (
          <EmptyState
            icon="calendar"
            title={o.notStarted[unit]}
            body={o.notStartedBody}
          />
        ) : comparison === null ? (
          <EmptyState
            icon="chart"
            title={o.noPrevious[unit]}
            body={o.noPreviousBody[unit]}
          />
        ) : (
          <>
            {comparison.direction === "same" ? (
              <p className={`text-title font-semibold ${tones.same}`}>
                {o.same[unit]}
              </p>
            ) : (
              <p
                className={`text-title font-semibold ${tones[comparison.direction]}`}
              >
                {(comparison.direction === "up" ? o.more : o.less)[unit](
                  fmt.money(Math.abs(comparison.diffPence)),
                )}
              </p>
            )}
            {comparison.pct !== null ? (
              <p
                className={`text-body font-semibold ${tones[comparison.direction]}`}
              >
                {percentText(comparison.pct)}
              </p>
            ) : null}
            <p className="text-caption text-muted">
              {o.against(
                fmt.money(comparison.currentPence),
                fmt.money(comparison.previousPence),
                inProgress,
              )}
            </p>
          </>
        )}
      </Card>
    </section>
  );
}
