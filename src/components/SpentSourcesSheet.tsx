"use client";

import { useI18n } from "@/i18n/client";
import { BottomSheet, Button } from "@/components/ds";
import { spentBySource, type Period, type SourcedTxn } from "@/lib/calc";

type Props = {
  open: boolean;
  onClose: () => void;
  txns: readonly SourcedTxn[];
  period: Period;
};

/**
 * FX4s (R135): Expenses' "Spent" by where the money came from, like D1i: from your budget (what Left to
 * spend counts), each trip's own money, each fund by name, then the total. A source shows only when
 * money came from it. Information only; Done closes it.
 */
export function SpentSourcesSheet({ open, onClose, txns, period }: Props) {
  const { m, fmt } = useI18n();
  const o = m.overview.sources;
  const split = spentBySource(txns, period);
  const rows = [
    ...(split.budgetPence !== 0 ? [{ key: "budget", label: o.budget, detail: o.budgetDetail, pence: split.budgetPence }] : []),
    // Keyed by fund: two funds can share a name.
    ...split.others.map((s) =>
      s.kind === "trip"
        ? { key: s.fundId, label: m.overview.source.fromTrip(s.name), detail: o.tripDetail, pence: s.pence }
        : { key: s.fundId, label: m.overview.source.fromFund(s.name), detail: o.fundDetail, pence: s.pence },
    ),
  ];
  return (
    <BottomSheet open={open} onClose={onClose} title={o.title(fmt.money(split.totalPence))} dismiss="none">
      <p className="-mt-2 text-caption text-muted">{o.subtitle(fmt.periodRange(period.start, period.end))}</p>
      <ul aria-label={o.label} className="tabular-nums">
        {rows.map(({ key, label, detail, pence }) => (
          <li key={key} className="flex min-h-13 items-center justify-between gap-3 border-b border-border py-2">
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="text-row font-medium">{label}</span>
              <span className="text-caption text-muted">{detail}</span>
            </span>
            <span className="shrink-0 text-row font-semibold whitespace-nowrap">{fmt.money(pence)}</span>
          </li>
        ))}
        <li className="flex min-h-13 items-center justify-between gap-3 py-2">
          <span className="text-row font-semibold">{o.total}</span>
          <span className="shrink-0 text-row font-semibold whitespace-nowrap">{fmt.money(split.totalPence)}</span>
        </li>
      </ul>
      <div className="pt-1 pb-4">
        <Button size="bottom" variant="primary" onClick={onClose}>
          {m.common.done}
        </Button>
      </div>
    </BottomSheet>
  );
}
