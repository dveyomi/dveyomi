import Link from "next/link";
import type { ReactNode } from "react";
import { focusRing } from "./focus";
import { Icon } from "./Icon";
import { ProgressBar, type ProgressBarProps } from "./ProgressBar";

type Props = {
  /** An `IconCircle` (40 in every list). */
  icon: ReactNode;
  title: string;
  amount?: ReactNode;
  /** Green for "left", red for "over"; the words say it too. */
  amountTone?: "default" | "left" | "over" | "due";
  detail?: ReactNode;
  /** A second line of detail; the row becomes 72. */
  secondLine?: ReactNode;
  /** A 6 bar under the name; the row becomes 72. */
  bar?: ProgressBarProps;
  /** Sits outside the row's link or button, at the end (⋯). */
  trailing?: ReactNode;
  href?: string;
  /** On a row with `href`, runs as it is tapped, before its screen opens (R111). */
  onClick?: () => void;
  /** An Ink 3 chevron after the amount, inside the link: the row opens a screen (E1, E2). */
  chevron?: boolean;
  /** A 24 tag under the detail ("Pays off a debt: £80 left", E1); the row grows to fit it. */
  tag?: ReactNode;
  /** Paused (E2): the icon fades and the words turn Ink 2, still 4.5:1. */
  paused?: boolean;
  /** An add row (B2): the name in brand 16/600 beside a brand + circle. */
  action?: boolean;
  /** Under the amount, 13 Ink 2: a category's share on Analytics (B7a). */
  amountDetail?: ReactNode;
  /** The change since last under the amount (B7e): amber "more", green "less"; Ink 2 for Same and the rest. */
  amountDetailTone?: "muted" | "more" | "less";
  /** A row that focuses something (B8): pressed while it is in focus, faded to 45% while another is. */
  pressed?: boolean;
  faded?: boolean;
  /** The button's name when tapping does more than the row shows (C16: "Category for Tesco: Groceries. Change"). */
  actionLabel?: string;
  /** A detail that may take two lines rather than be cut ("Day 10 of 43 · £312.40 spent", H1-2); the row grows to fit. */
  wrapDetail?: boolean;
  /** The name in 600 (a fund or a trip on Saving, F1). */
  strong?: boolean;
  /** At the end of the detail line, never cut: a fund's "No date", a trip's "£47 a day" (F1). */
  detailEnd?: ReactNode;
  /** A setting's value before the chevron (I1's 24th, UK time, System): 15 Ink 2 regular, never cut. */
  value?: ReactNode;
};

// "due": still to pay, in brand dark (Coming up, B1, E3).
const detailTones = { muted: "text-muted", more: "text-warning-fg", less: "text-positive-fg" };
const amountTones = { default: "text-text", left: "text-positive-fg", over: "text-danger-fg", due: "text-accent-tint-ink" };

/**
 * DS3 List row. 64 for a name and one line of detail; 72 with a bar or two lines (R59). Name 16/500
 * (truncates) over detail 13 Ink 2, amount right 16/600 (never wraps). Rows of one group sit together
 * in one parent: the last one has no divider (R61).
 */
export function ListRow({ icon, title, amount, amountTone = "default", detail, secondLine, bar, trailing, href, onClick, chevron, tag, paused, action = false, amountDetail, amountDetailTone = "muted", pressed, faded = false, actionLabel, wrapDetail = false, strong = false, detailEnd, value }: Props) {
  const tall = bar !== undefined || secondLine !== undefined;
  const chevronEl = (
    <span data-chevron className="shrink-0 text-muted-2">
      <Icon name="chevron-right" size="sm" />
    </span>
  );
  const ink = paused ? "text-muted" : "";
  const amountPart =
    amount !== undefined && amountDetail !== undefined ? (
      <span className="flex shrink-0 flex-col items-end">
        <span className={`text-row font-semibold whitespace-nowrap tabular-nums ${amountTones[amountTone]}`}>{amount}</span>
        <span className={`text-caption whitespace-nowrap tabular-nums ${detailTones[amountDetailTone]}`}>{amountDetail}</span>
      </span>
    ) : amount !== undefined ? (
      <span className={`shrink-0 text-row font-semibold whitespace-nowrap tabular-nums ${paused ? "text-muted" : amountTones[amountTone]}`}>{amount}</span>
    ) : null;
  const valueEl = value !== undefined ? <span className="shrink-0 text-row whitespace-nowrap text-muted">{value}</span> : null;
  const amountEl =
    amount !== undefined || chevron || value !== undefined ? (
      <>
        {amountPart}
        {valueEl}
        {chevron ? chevronEl : null}
      </>
    ) : null;
  const tagEl = tag !== undefined ? <span className="mt-1 flex">{tag}</span> : null;
  const iconEl = paused ? (
    <span data-row-icon className="flex shrink-0 opacity-55">
      {icon}
    </span>
  ) : (
    icon
  );
  const detailText = detail !== undefined ? <span data-wraps={wrapDetail ? "" : undefined} className={`block text-caption text-muted ${wrapDetail ? "line-clamp-2" : "truncate"}`}>{detail}</span> : null;
  const detailEl =
    detailEnd !== undefined ? (
      <span className="flex items-baseline justify-between gap-2">
        {detailText ?? <span />}
        <span className="shrink-0 text-caption whitespace-nowrap text-muted tabular-nums">{detailEnd}</span>
      </span>
    ) : (
      detailText
    );
  const weight = strong ? "font-semibold" : "font-medium";
  const secondEl = secondLine !== undefined ? <span className="block truncate text-caption text-muted">{secondLine}</span> : null;

  // A row with a bar keeps its chevron after the whole column, centred (F1's Trips).
  const body = bar ? (
    <>
      {icon}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="flex items-baseline justify-between gap-2">
          <span className={`min-w-0 truncate text-row ${weight}`}>{title}</span>
          {amountPart}
        </span>
        <span className="mt-1.5 mb-1 block">
          <ProgressBar {...bar} />
        </span>
        {detailEl}
        {secondEl}
      </span>
      {chevron ? chevronEl : null}
    </>
  ) : (
    <>
      {iconEl}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={`block truncate text-row ${action ? "font-semibold text-accent-fg" : weight} ${ink}`}>{title}</span>
        {detailEl}
        {secondEl}
        {tagEl}
      </span>
      {amountEl}
    </>
  );

  const inner = "flex min-w-0 flex-1 items-center gap-3 self-stretch text-left";
  const main =
    href !== undefined ? (
      <Link href={href} onClick={onClick} className={`${inner} press-row ${focusRing}`}>
        {body}
      </Link>
    ) : onClick ? (
      <button type="button" onClick={onClick} aria-pressed={pressed} aria-label={actionLabel} className={`${inner} press-row ${focusRing}`}>
        {body}
      </button>
    ) : (
      <div className={inner}>{body}</div>
    );

  return (
    <div data-faded={faded ? "" : undefined} className={`flex items-center gap-2 border-b border-border last:border-b-0 transition-opacity duration-200 motion-reduce:transition-none ${faded ? "opacity-45" : ""} ${tag !== undefined || wrapDetail ? "min-h-row py-2" : tall ? "h-row-tall" : "h-row"}`}>
      {main}
      {trailing}
    </div>
  );
}
