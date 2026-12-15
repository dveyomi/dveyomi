import Link from "next/link";
import type { ReactNode } from "react";
import { focusRing } from "./focus";
import { ProgressBar, type ProgressBarProps } from "./ProgressBar";

type Props = {
  /** An `IconCircle` (40 in every list). */
  icon: ReactNode;
  title: string;
  amount?: ReactNode;
  /** Green for "left", red for "over"; the words say it too. */
  amountTone?: "default" | "left" | "over";
  detail?: ReactNode;
  /** A second line of detail; the row becomes 72. */
  secondLine?: ReactNode;
  /** A 6 bar under the name; the row becomes 72. */
  bar?: ProgressBarProps;
  /** Sits outside the row's link or button, at the end (⋯). */
  trailing?: ReactNode;
  href?: string;
  onClick?: () => void;
};

const amountTones = { default: "text-text", left: "text-positive-fg", over: "text-danger-fg" };

/**
 * DS3 List row. 64 for a name and one line of detail; 72 with a bar or two lines (R59). Name 15/500
 * (truncates) over detail 13 Ink 2, amount right 15/600 (never wraps). Rows of one group sit together
 * in one parent: the last one has no divider (R61).
 */
export function ListRow({ icon, title, amount, amountTone = "default", detail, secondLine, bar, trailing, href, onClick }: Props) {
  const tall = bar !== undefined || secondLine !== undefined;
  const amountEl =
    amount !== undefined ? (
      <span className={`shrink-0 text-row font-semibold whitespace-nowrap tabular-nums ${amountTones[amountTone]}`}>{amount}</span>
    ) : null;
  const detailEl = detail !== undefined ? <span className="block truncate text-caption text-muted">{detail}</span> : null;
  const secondEl = secondLine !== undefined ? <span className="block truncate text-caption text-muted">{secondLine}</span> : null;

  const body = bar ? (
    <>
      {icon}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="flex items-baseline justify-between gap-2">
          <span className="min-w-0 truncate text-row font-medium">{title}</span>
          {amountEl}
        </span>
        <span className="mt-1.5 mb-1 block">
          <ProgressBar {...bar} />
        </span>
        {detailEl}
        {secondEl}
      </span>
    </>
  ) : (
    <>
      {icon}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="block truncate text-row font-medium">{title}</span>
        {detailEl}
        {secondEl}
      </span>
      {amountEl}
    </>
  );

  const inner = "flex min-w-0 flex-1 items-center gap-3 self-stretch text-left";
  const main =
    href !== undefined ? (
      <Link href={href} className={`${inner} ${focusRing}`}>
        {body}
      </Link>
    ) : onClick ? (
      <button type="button" onClick={onClick} className={`${inner} ${focusRing}`}>
        {body}
      </button>
    ) : (
      <div className={inner}>{body}</div>
    );

  return (
    <div className={`flex items-center gap-2 border-b border-border last:border-b-0 ${tall ? "h-row-tall" : "h-row"}`}>
      {main}
      {trailing}
    </div>
  );
}
