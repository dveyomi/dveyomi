"use client";

import { useI18n } from "@/i18n/client";

/**
 * DS3 Leftover, coming back later: a quiet row, the amount on the left in Ink 2 ("£158.20 left over"),
 * where it went on the right ("Moved to Emergency savings") (R20). No Change link (R22).
 */
export function LeftoverRow({ amountPence, label, where }: { amountPence: number; label: string; where: string }) {
  const { m, fmt } = useI18n();
  return (
    <p className="flex items-baseline justify-between gap-3 border-t border-border pt-2.5 text-label">
      <span className="shrink-0 text-muted tabular-nums">{m.ds.amountLabel(fmt.money(amountPence), label)}</span>
      <span className="min-w-0 text-right">{where}</span>
    </p>
  );
}
