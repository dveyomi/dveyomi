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
};

/**
 * DS3 Mini card, two side by side (H3-5's Trip money and Cash): white, radius 20, 14 padding; a 28 icon
 * circle beside its label (13, Ink 2), the amount (17/600), one line (12) and an optional action.
 */
export function MiniCard({ icon, tone, label, amount, line, action }: Props) {
  const link = action ? (
    <Link
      href={action.href}
      className={`flex min-h-8 items-center self-start text-caption font-semibold text-accent-fg ${focusRing}`}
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
  return (
    <div data-mini-card className="flex min-w-0 flex-col gap-1 rounded-lg bg-card p-3.5 shadow-card">
      {body}
      {link}
    </div>
  );
}
