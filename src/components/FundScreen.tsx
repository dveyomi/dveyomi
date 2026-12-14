"use client";

import { useI18n } from "@/i18n/client";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { FundMovementSheet } from "@/components/FundForms";
import { FundHistoryList } from "@/components/FundHistory";
import { Button, Money, seriesFill } from "@/components/ui";
import { monthlyToTarget, type IsoDate, type YearMonth } from "@/lib/calc";
import type { FundView } from "@/lib/data/funds";
import { parseColour } from "./categoryIcon";

/**
 * A fund's own screen (board 13c): what is saved, progress to the target, about how much to put in
 * each month to get there by its date, Add money / Withdraw, and every movement in and out.
 */
export function FundScreen({ fund, today }: { fund: FundView; today: IsoDate }) {
  const { fmt, m } = useI18n();
  const sv = m.saving;
  const router = useRouter();
  const historyId = useId();
  const [sheet, setSheet] = useState<"contribution" | "withdrawal" | null>(null);
  const [status, setStatus] = useState("");
  const series = parseColour(fund.colour) ?? 1;
  const pct = Math.max(0, Math.min(100, fund.progressPercent ?? 0));
  const monthly = monthlyToTarget(fund.targetPence, fund.balancePence, today, fund.targetDate);
  const month = fund.targetDate ? fmt.monthYear(fund.targetDate.slice(0, 7) as YearMonth) : null;

  return (
    <div className="flex flex-col gap-4">
      <p role="status" className="sr-only">
        {status}
      </p>
      <section className="flex flex-col gap-3 rounded-lg bg-card px-4 pt-3 pb-4">
        <div className="flex flex-col">
          <span className="text-caption text-muted">{sv.saved}</span>
          <span className={`text-total font-bold tracking-tight ${fund.balancePence < 0 ? "text-danger-fg" : ""}`}>
            <Money pence={fund.balancePence} tone="neutral" />
          </span>
        </div>
        {fund.targetPence !== null ? (
          <div className="flex flex-col gap-1.5">
            <span
              role="progressbar"
              aria-label={sv.progress(fund.name)}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(pct)}
              className="h-2 overflow-hidden rounded-pill bg-track"
            >
              <span className={`block h-full rounded-pill ${seriesFill(series)}`} style={{ width: `${pct}%` }} />
            </span>
            <span className="flex justify-between gap-2 text-caption text-muted tabular-nums">
              <span>{sv.target(fund.progressPercent ?? 0, fmt.moneyTrim(fund.targetPence))}</span>
              <span>{month ? sv.byMonth(month) : sv.noDate}</span>
            </span>
          </div>
        ) : (
          <span className="text-caption text-muted">{sv.noTarget}</span>
        )}
        {monthly !== null && month ? <p className="text-body text-text">{sv.plan(fmt.moneyTrim(monthly), month)}</p> : null}
        <div className="grid grid-cols-2 gap-2 pt-1">
          <Button variant="primary" fullWidth onClick={() => setSheet("contribution")}>
            {sv.addMoney}
          </Button>
          <Button variant="secondary" fullWidth disabled={fund.balancePence <= 0} onClick={() => setSheet("withdrawal")}>
            {sv.withdraw}
          </Button>
        </div>
      </section>

      <section aria-labelledby={historyId} className="flex flex-col rounded-lg bg-card px-4 pt-1.5 pb-2">
        <h2 id={historyId} className="flex min-h-11 items-center text-body font-semibold">
          {sv.moneyInOut}
        </h2>
        <FundHistoryList fund={fund} today={today} />
      </section>

      {sheet ? (
        <FundMovementSheet
          fund={fund}
          kind={sheet}
          today={today}
          onClose={() => setSheet(null)}
          onDone={(message) => {
            setSheet(null);
            setStatus(message);
            router.refresh();
          }}
        />
      ) : null}
    </div>
  );
}
