import { Button } from "./Button";
import type { IconName } from "./Icon";
import { IconCircle } from "./IconCircle";
import type { Series } from "./series";

type Props = {
  icon: IconName;
  tone: Series | "brand" | "sky";
  /** 17/600: "£103.18". */
  amount: string;
  /** 13, Ink 2: "NT$4,215 cash left". */
  line: string;
  /** The one action, a tinted 44 button on the right: "Take out cash". */
  action: { label: string; href: string };
};

/**
 * DS3 Balance card (X-CashC, H3-5n's Cash row on a trip with no budget, R140): white, radius 20, 16 padding,
 * one row: a 40 icon circle, the amount over its line, and the action on the right (Mobbin: Revolut's Cash row).
 */
export function BalanceCard({ icon, tone, amount, line, action }: Props) {
  return (
    <section data-balance-card className="flex items-center gap-3 rounded-lg bg-card p-4 shadow-card">
      <IconCircle icon={icon} tone={tone} />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-heading font-semibold tabular-nums">{amount}</span>
        <span className="truncate text-caption text-muted">{line}</span>
      </div>
      <Button size="card" variant="tint" href={action.href}>
        {action.label}
      </Button>
    </section>
  );
}
