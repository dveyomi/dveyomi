import type { ReactNode } from "react";
import { ProgressBar, type ProgressBarProps } from "./ProgressBar";

type Props = {
  /** An `IconCircle` (40). */
  icon: ReactNode;
  title: string;
  amount: ReactNode;
  /** Under the name, 13 Ink 2: "Booked", "Planned £700". */
  detail?: ReactNode;
  /** Under the amount, 13 Ink 2: "✓ Paid", "£10 under". */
  detailEnd?: ReactNode;
  /** A 6 bar under both lines (Plan vs spent, H4-2). */
  bar?: ProgressBarProps;
};

/**
 * DS3 Plan row (a trip's plan, H2-2, H3-5; Plan vs spent, H4-2): a 40 circle, then the name (15/500) and
 * the amount (15/600) on one line, and under them a detail on each side; optionally a 6 bar. 12 above
 * and below; rows of one card are divided by a line (R61).
 */
export function PlanRow({ icon, title, amount, detail, detailEnd, bar }: Props) {
  return (
    <div className="flex items-start gap-3 py-3">
      {icon}
      <div className="min-w-0 flex-1">
        <div className="flex justify-between gap-2">
          <span className="min-w-0 truncate text-row font-medium">{title}</span>
          <span className="shrink-0 text-row font-semibold whitespace-nowrap tabular-nums">{amount}</span>
        </div>
        {detail !== undefined || detailEnd !== undefined ? (
          <div className="mt-0.5 flex justify-between gap-2 text-caption text-muted">
            <span className="min-w-0 truncate">{detail}</span>
            {detailEnd !== undefined ? <span className="shrink-0 whitespace-nowrap">{detailEnd}</span> : null}
          </div>
        ) : null}
        {bar ? (
          <div className="mt-2">
            <ProgressBar {...bar} />
          </div>
        ) : null}
      </div>
    </div>
  );
}
