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
  /** The card's one amount (34); with `figures`, leave it out. */
  amountPence?: number;
  /** Two figures side by side in place of the amount, 24 each, a line between (E1: Left to pay · Paid). */
  figures?: [{ label: string; pence: number }, { label: string; pence: number }];
  /** The bar: what's spent of the total, and how much of the budget's time has gone (a mark). */
  bar?: { spentPence: number; totalPence: number; elapsedShare: number; tone?: "default" | "fast" | "over"; /** The Budget card's tooltip, "spent from your budget" (D1t). */ ofBudget?: boolean };
  /** Beside the amount: the amber "−£84.20" of a budget that starts short (ST1c). */
  amountAside?: ReactNode;
  /** The starts-short roll on the budget's first open: the planned amount it rolls down from (ST1d). */
  amountRollFrom?: number;
  /** ONE line under the bar (14): "£189.86 a day · 11 days left", usually a link to the D1i sheet. */
  line?: ReactNode;
  /**
   * Every recurring payment still due by the end of the budget, passed in by the caller (not the
   * want-only billsDue* figures the daily amount uses).
   */
  bills?: { duePence: number; byDate: IsoDate; count: number; href: string };
  /** "figure": a 24 amount under its label, the status beside both (C13's Total). */
  amountSize?: "card" | "figure";
  /** "over": the amount in red, for "Over budget by" (D10). */
  amountTone?: "default" | "over";
  /** In place of the bills row when there are no recurring payments: "Add your bills and subscriptions ›" (E4). */
  invite?: { label: string; href: string };
  /** A category's 48 icon circle: the label and amount sit beside it (D3). */
  icon?: ReactNode;
  /** A status chip at the top right ("On track"). */
  status?: ReactNode;
  /** Names the card's amount and bar, so they move when they change ("left:2026-12-01", R147, R149). */
  remember?: string;
  /** After the line: a LeftoverLine (D9c), a LeftoverRow (D9r). */
  children?: ReactNode;
};

const pct = (n: number) => Math.min(100, Math.max(0, n * 100));

/**
 * DS3 Summary card: white, radius 20. Label (13, Ink 2), the amount (34), the bar, then one line (14).
 * Tapping the bar shows "£1,529.25 spent of £3,886.23" (R78). Bills row at the bottom.
 */
export function SummaryCard({ label, amountPence = 0, figures, amountSize = "card", amountTone = "default", icon, bar, line, bills, invite, status, amountAside, amountRollFrom, remember, children }: Props) {
  const { m, fmt } = useI18n();
  const [tip, setTip] = useState(false);
  const spentShare = bar ? (bar.totalPence > 0 ? (bar.spentPence / bar.totalPence) * 100 : 0) : 0;

  return (
    // 10 apart above a bills or invite row (D1, D1b, E4), 12 everywhere else (D3, D9–D13).
    <section className={`flex flex-col ${bills || invite || figures ? "gap-2.5" : "gap-3"} rounded-lg bg-card p-4 shadow-card`}>
      {icon ? (
        <div className="flex items-center gap-3">
          {icon}
          <span className="flex min-w-0 flex-col">
            <span className="text-caption text-muted">{label}</span>
            <span className={amountTone === "over" ? "text-danger-fg" : ""}>
              <Money pence={amountPence} size="card" remember={remember} />
            </span>
          </span>
        </div>
      ) : figures ? (
        <>
          <span className="text-caption text-muted">{label}</span>
          <dl className="grid grid-cols-2 gap-3">
            {figures.map((f, i) => (
              <div key={f.label} className={`flex min-w-0 flex-col ${i === 1 ? "border-l border-border-line pl-4" : ""}`}>
                <dt className="truncate text-caption text-muted">{f.label}</dt>
                <dd>
                  <span className="block text-figure font-semibold whitespace-nowrap tabular-nums">
                    <Money pence={f.pence} />
                  </span>
                </dd>
              </div>
            ))}
          </dl>
        </>
      ) : amountSize === "figure" ? (
        <div className="flex items-start justify-between gap-3">
          <span className="flex min-w-0 flex-col">
            <span className="text-caption text-muted">{label}</span>
            <span data-figure className={`text-figure font-semibold whitespace-nowrap tabular-nums ${amountTone === "over" ? "text-danger-fg" : ""}`}>
              <Money pence={amountPence} />
            </span>
          </span>
          {status}
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between gap-2">
            <span className="text-caption text-muted">{label}</span>
            {status}
          </div>
          {amountAside ? (
            <span className="-mt-1.5 flex items-center gap-2.5">
              <span className={amountTone === "over" ? "text-danger-fg" : ""}>
                <Money pence={amountPence} size="card" rollFrom={amountRollFrom} remember={remember} />
              </span>
              {amountAside}
            </span>
          ) : (
            <span className={`-mt-1.5 ${amountTone === "over" ? "text-danger-fg" : ""}`}>
              <Money pence={amountPence} size="card" remember={remember} />
            </span>
          )}
        </>
      )}
      {bar ? (
        <div className="relative">
          <button
            type="button"
            aria-label={m.ds.showSpent}
            aria-expanded={tip}
            onClick={() => setTip((o) => !o)}
            className={`${hitArea} block w-full rounded-pill ${focusRing}`}
          >
            <ProgressBar valuePercent={spentShare} size="summary" tone={bar.tone} remember={remember} />
            <span
              data-elapsed
              aria-hidden="true"
              className="absolute -inset-y-1 w-0.5 -translate-x-1/2 bg-text"
              style={{ left: `${pct(bar.elapsedShare)}%` }}
            />
          </button>
          <Tooltip open={tip} onClose={() => setTip(false)} anchorPercent={spentShare} text={<SpentOf spent={fmt.money(bar.spentPence)} total={fmt.money(bar.totalPence)} ofBudget={bar.ofBudget} />} />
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
      ) : invite ? (
        <Link
          href={invite.href}
          className={`-mx-4 mt-1 -mb-4 flex min-h-picker items-center justify-between gap-2 rounded-b-lg border-t border-border-line px-4 text-label font-semibold text-accent-fg ${focusRing}`}
        >
          <span className="min-w-0">{invite.label}</span>
          <Icon name="chevron-right" size="sm" />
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

function SpentOf({ spent, total, ofBudget }: { spent: string; total: string; ofBudget?: boolean }) {
  const { m } = useI18n();
  return <BoldAmount text={ofBudget ? m.ds.spentFromBudget(spent, total) : m.ds.spentOf(spent, total)} amount={spent} />;
}
