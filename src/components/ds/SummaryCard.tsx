"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { useI18n } from "@/i18n/client";
import type { IsoDate } from "@/lib/calc";
import { focusRing } from "./focus";
import { hitArea } from "./hitArea";
import { Icon } from "./Icon";
import { Money } from "./Money";
import { ProgressBar } from "./ProgressBar";
import { Tooltip } from "./Tooltip";

type Props = {
  label: string;
  amountPence: number;
  /** The bar: what's spent of the total, and how much of the budget's time has gone (a mark). */
  bar?: { spentPence: number; totalPence: number; elapsedShare: number; tone?: "default" | "fast" | "over" };
  /** ONE line under the bar (14): "£189.86 a day · 11 days left", usually a link to the D1i sheet. */
  line?: ReactNode;
  /**
   * Every recurring payment still due by the end of the budget, passed in by the caller (not the
   * want-only billsDue* figures the daily amount uses).
   */
  bills?: { duePence: number; byDate: IsoDate; count: number; href: string };
  /** A status chip at the top right ("On track"). */
  status?: ReactNode;
  /** After the line: a LeftoverLine (D9c), a LeftoverRow (D9r). */
  children?: ReactNode;
};

const pct = (n: number) => Math.min(100, Math.max(0, n * 100));

/**
 * DS3 Summary card: white, radius 20. Label (13, Ink 2), the amount (34), the bar, then one line (14).
 * Tapping the bar shows "£1,529.25 spent of £3,886.23" (R78). Bills row at the bottom.
 */
export function SummaryCard({ label, amountPence, bar, line, bills, status, children }: Props) {
  const { m, fmt } = useI18n();
  const [tip, setTip] = useState(false);
  const spentShare = bar ? (bar.totalPence > 0 ? (bar.spentPence / bar.totalPence) * 100 : 0) : 0;

  return (
    <section className="flex flex-col gap-2.5 rounded-lg bg-card p-4 shadow-card">
      <div className="flex items-center justify-between gap-2">
        <span className="text-caption text-muted">{label}</span>
        {status}
      </div>
      <span className="-mt-1.5">
        <Money pence={amountPence} size="card" />
      </span>
      {bar ? (
        <div className="relative">
          <button
            type="button"
            aria-label={m.ds.showSpent}
            aria-expanded={tip}
            onClick={() => setTip((o) => !o)}
            className={`${hitArea} block w-full rounded-pill ${focusRing}`}
          >
            <ProgressBar valuePercent={spentShare} size="summary" tone={bar.tone} />
            <span
              data-elapsed
              aria-hidden="true"
              className="absolute -inset-y-1 w-0.5 -translate-x-1/2 bg-text"
              style={{ left: `${pct(bar.elapsedShare)}%` }}
            />
          </button>
          <Tooltip open={tip} onClose={() => setTip(false)} anchorPercent={spentShare} text={<SpentOf spent={fmt.money(bar.spentPence)} total={fmt.money(bar.totalPence)} />} />
        </div>
      ) : null}
      {line !== undefined ? <div className="text-label">{line}</div> : null}
      {children}
      {bills ? (
        <Link
          href={bills.href}
          className={`-mx-4 mt-1 -mb-4 flex min-h-picker items-center justify-between gap-2 rounded-b-lg border-t border-border-line px-4 text-label ${focusRing}`}
        >
          <span className="min-w-0">
            <BoldAmount text={m.ds.billsBy(fmt.money(bills.duePence), fmt.dayMonth(bills.byDate))} amount={fmt.money(bills.duePence)} />
          </span>
          <span className="flex shrink-0 items-center gap-1 font-semibold whitespace-nowrap text-accent-fg">
            {m.ds.payments(bills.count)}
            <Icon name="chevron-right" size="sm" />
          </span>
        </Link>
      ) : null}
    </section>
  );
}

/** A sentence with its amount in 600, in whatever order the language puts it. */
function BoldAmount({ text, amount }: { text: string; amount: string }) {
  const at = text.indexOf(amount);
  if (at < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <b className="font-semibold tabular-nums">{amount}</b>
      {text.slice(at + amount.length)}
    </>
  );
}

function SpentOf({ spent, total }: { spent: string; total: string }) {
  const { m } = useI18n();
  return <BoldAmount text={m.ds.spentOf(spent, total)} amount={spent} />;
}
