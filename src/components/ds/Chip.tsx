import Link from "next/link";
import type { ReactNode } from "react";
import { focusRing } from "./focus";
import { hitArea } from "./hitArea";

export type ChipTone = "neutral" | "brand" | "positive" | "warning" | "danger";

const tones: Record<ChipTone, string> = {
  neutral: "bg-card-raised text-muted",
  brand: "bg-accent-tint text-accent-tint-ink",
  positive: "bg-positive-tint text-positive-fg",
  warning: "bg-warning-tint text-warning-fg",
  danger: "bg-danger-tint text-danger-fg",
};

const sizes = {
  // 24, for tags and status you read: "Now", "+£100", "Pays off a debt".
  read: "h-chip px-2 text-micro",
  // 28, for chips you tap: "£122.98 in bills by 23 Dec".
  tap: "h-chip-tap px-3 text-caption",
  // 36, the status beside a tab screen's title: "✓ On track", "Over budget" (D1, D10).
  header: "h-9 px-3 text-caption",
};

type Props = { size: "read" | "tap" | "header"; tone: ChipTone; children: ReactNode; onClick?: () => void; /** A chip that opens a screen (B1 bills → Recurring). */ href?: string };

/** DS2 Small chip. Never wraps and never shrinks: the text beside it gives way. Status never by colour alone. */
export function Chip({ size, tone, children, onClick, href }: Props) {
  const classes = `inline-flex shrink-0 items-center gap-1 rounded-pill font-semibold whitespace-nowrap ${sizes[size]} ${tones[tone]}`;
  if (href !== undefined)
    return (
      <Link href={href} className={`${hitArea} press ${classes} ${focusRing}`}>
        {children}
      </Link>
    );
  // data-badge: the layout check's wrappedButtons measures every chip you read (it once broke over two lines).
  if (!onClick)
    return (
      <span data-badge className={classes}>
        {children}
      </span>
    );
  return (
    <button type="button" onClick={onClick} className={`${hitArea} press ${classes} ${focusRing}`}>
      {children}
    </button>
  );
}
