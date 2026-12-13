"use client";

import { useI18n } from "@/i18n/client";
import Link from "next/link";
import { Icon, seriesFill, seriesInk, seriesTint, type IconName, type Series } from "@/components/ui";
import { focusRing } from "@/components/ui/focus";
import { percentLeft, type CategoryFigure } from "@/lib/calc";

type AllocationRowProps = {
  figure: CategoryFigure;
  name: string;
  icon: IconName;
  /** The category's own colour, for its icon and bar. */
  series?: Series;
};

/**
 * One category in the Budget list: tinted icon, name with "£139 left of £200" beside it and a
 * thin bar under, linking to the category. The ⋯ menu sits beside it in the list.
 */
export function AllocationRow({ figure, name, icon, series }: AllocationRowProps) {
  const { m, fmt } = useI18n();
  const b = m.budget;
  const pct = percentLeft(figure);
  const over = figure.overPence > 0;
  const spentShare = pct === null ? 0 : over ? 100 : 100 - pct;
  const [left, of] = b.leftOf(fmt.moneyTrim(figure.leftPence), fmt.moneyTrim(figure.allocatedPence));
  return (
    <Link
      href={`/budget/${figure.categoryId}`}
      className={`flex min-w-0 flex-1 items-center gap-3 rounded-md py-3 pl-3.5 text-text ${focusRing}`}
    >
      <span
        className={`flex size-10 shrink-0 items-center justify-center rounded-pill ${series ? seriesTint(series) : "bg-card-raised"}`}
      >
        <span className={series ? seriesInk(series) : "text-muted"}>
          <Icon name={icon} />
        </span>
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="flex items-baseline justify-between gap-2">
          <span className="truncate text-row font-semibold">{name}</span>
          <span className="shrink-0 text-caption text-muted tabular-nums">
            {pct === null ? (
              b.noBudgetSpent(fmt.moneyTrim(figure.spentPence))
            ) : over ? (
              <b className="font-semibold text-danger-fg">{b.over(fmt.moneyTrim(figure.overPence))}</b>
            ) : (
              <>
                <b className="font-semibold text-text">{left}</b>
                {of}
              </>
            )}
          </span>
        </span>
        <span
          role="progressbar"
          aria-label={b.budgetLeft(name)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(spentShare)}
          aria-valuetext={over ? m.ui.overBudget : undefined}
          className="h-1.5 overflow-hidden rounded-pill bg-track"
        >
          <span
            className={`block h-full rounded-pill ${over ? "bg-danger-fg" : series ? seriesFill(series) : "bg-accent"}`}
            style={{ width: `${spentShare}%` }}
          />
        </span>
      </span>
    </Link>
  );
}
