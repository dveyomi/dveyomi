import Link from "next/link";
import { focusRing } from "./focus";
import type { IconName } from "./Icon";
import { IconCircle } from "./IconCircle";
import type { Series } from "./series";

type Props = {
  icon: IconName;
  tone: Series | "brand" | "sky";
  label: string;
  amount: string;
  /** 12, Ink 2: "for card payments", "NT$4,215 left". */
  line: string;
  /** One text action (13/600, brand), no arrow (R69): "Take out cash". */
  action?: { label: string; href: string };
  /** On its own at full width (a trip with no budget, 24 Dec): the action moves to the right of the amount. */
  wide?: boolean;
};

/**
 * DS3 Mini card, two side by side (H3-5's Trip money and Cash): white, radius 20, 14 padding; a 28 icon
 * circle beside its label (13, Ink 2), the amount (17/600), one line (12) and an optional action.
 */
export function MiniCard({ icon, tone, label, amount, line, action, wide = false }: Props) {
  const link = action ? (
    <Link
      href={action.href}
      className={`flex min-h-8 items-center text-caption font-semibold text-accent-fg ${wide ? "shrink-0" : "self-start"} ${focusRing}`}
    >
      {action.label}
    </Link>
  ) : null;
  const body = (
    <>
      <span className="flex items-center gap-2 text-caption text-muted">
        <IconCircle icon={icon} tone={tone} size="sm" />
        <span className="min-w-0 truncate">{label}</span>
      </span>
      <span className="mt-1 text-heading font-semibold tabular-nums">{amount}</span>
      <span className="text-micro text-muted">{line}</span>
    </>
  );
  // Wide, like a full-width balance row (Mobbin: Lightyear's Cash, Crypto.com's balance card): what you
  // have on the left, the action on the right, so the card isn't a wide empty box.
  return wide ? (
    <div data-mini-card data-wide className="flex min-w-0 flex-row items-center gap-3 rounded-lg bg-card p-3.5 shadow-card">
      <div className="flex min-w-0 flex-1 flex-col gap-1">{body}</div>
      {link}
    </div>
  ) : (
    <div data-mini-card className="flex min-w-0 flex-col gap-1 rounded-lg bg-card p-3.5 shadow-card">
      {body}
      {link}
    </div>
  );
}
