"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useI18n } from "@/i18n/client";
import { coverOverspendAction } from "@/app/(app)/budget/cover/actions";
import { Button, Icon, IconCircle, ScreenHeader, SummaryCard, TextInput, focusRing } from "@/components/ds";
import { parseColour } from "./categoryIcon";
import { fundIcon } from "./SavingTab";

type Fund = { id: string; name: string; balancePence: number; icon: string | null; colour: string | null; kind: "saving" | "trip" };

type Props = {
  /** How far this budget is over (left to spend below zero). */
  overPence: number;
  /** The categories over their own budget, most over first. */
  over: { name: string; overPence: number }[];
  /** Saving funds with money in them. */
  funds: Fund[];
};

/**
 * D13 Cover the overspend (from D10 Move money): the amount card in red, then each fund with an
 * amount and what it holds, and "All covered" once the amounts add up. Move £84.20 takes them into
 * this budget; "Leave it" goes back and lets it come off the next budget at the review.
 * Built from F6b: the same amount card, rows with a field and the same covered line.
 */
export function CoverOverspend({ overPence, over, funds }: Props) {
  const { m, fmt } = useI18n();
  const b = m.budget;
  const [texts, setTexts] = useState<Record<string, string>>(() => prefill(funds, overPence, fmt.money));
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const amounts = funds.map((f) => {
    const pence = fmt.parseOptional(texts[f.id] ?? "");
    return { fund: f, pence, bad: pence === null || pence < 0 || pence > f.balancePence };
  });
  const valid = amounts.every((a) => !a.bad);
  const given = amounts.reduce((sum, a) => sum + (a.pence ?? 0), 0);
  const remaining = overPence - given;

  function move() {
    start(async () => {
      const result = await coverOverspendAction(amounts.filter((a) => (a.pence ?? 0) > 0).map((a) => ({ fundId: a.fund.id, amountPence: a.pence! })));
      if (result?.error) setError(result.error);
    });
  }

  return (
    <div className="flex min-h-dvh flex-col gap-4 pb-6" aria-busy={pending || undefined}>
      <ScreenHeader kind="back" backHref="/budget" title={b.coverTitle} />
      <SummaryCard
        label={b.overByTitle}
        amountPence={overPence}
        amountTone="over"
        line={over.length > 0 ? <span className="text-caption text-muted">{over.map((o) => b.coverOverLine(o.name, fmt.money(o.overPence))).join(" · ")}</span> : undefined}
      />

      {funds.length === 0 ? (
        <p className="rounded-lg bg-card p-4 text-label text-muted shadow-card">{b.noSavingsToCover}</p>
      ) : (
        <section aria-labelledby="cover-from" className="rounded-lg bg-card px-4 pt-4 shadow-card">
          <h2 id="cover-from" className="text-heading font-semibold">
            {b.takeItFrom}
          </h2>
          {amounts.map(({ fund, pence, bad }) => (
            <div key={fund.id} className="flex flex-col gap-2.5 border-b border-border py-3">
              <span className="flex items-center gap-3 text-row font-medium">
                <IconCircle icon={fundIcon(fund)} tone={parseColour(fund.colour) ?? 3} />
                {fund.name}
              </span>
              <TextInput
                label={fund.name}
                inputMode="decimal"
                autoComplete="off"
                value={texts[fund.id] ?? ""}
                placeholder={fmt.moneyTrim(0)}
                error={bad ? (pence !== null && pence > fund.balancePence ? m.errors.withdrawTooMuch(fmt.money(fund.balancePence)) : m.validation.amountOptional[fmt.currency]) : undefined}
                onChange={(e) => setTexts((t) => ({ ...t, [fund.id]: e.target.value }))}
                aside={b.savedOf(fmt.money(fund.balancePence))}
              />
            </div>
          ))}
          <p
            className={`flex min-h-12 items-center justify-between gap-2 text-label ${remaining === 0 && valid ? "text-positive-fg" : remaining < 0 || !valid ? "text-danger-fg" : "text-warning-fg"}`}
          >
            {remaining === 0 ? (
              <span className="flex items-center gap-1.5">
                <Icon name="check" size="sm" />
                {b.allCovered}
              </span>
            ) : remaining < 0 ? (
              <span>{b.coverTooMuch(fmt.money(-remaining))}</span>
            ) : (
              <span>{b.stillToCover(fmt.money(remaining))}</span>
            )}
            <span className="tabular-nums">{b.coveredOf(fmt.money(given), fmt.money(overPence))}</span>
          </p>
        </section>
      )}

      {error ? (
        <p role="alert" className="text-label text-danger-fg">
          {error}
        </p>
      ) : null}

      <div className="mt-auto flex flex-col items-center gap-1">
        {funds.length > 0 ? (
          <Button size="bottom" variant="primary" disabled={pending || !valid || given <= 0 || remaining < 0} onClick={move}>
            {b.moveAmount(fmt.money(given))}
          </Button>
        ) : null}
        <Link href="/budget" className={`flex min-h-icon-button items-center rounded-pill px-3 text-label font-semibold text-accent-fg ${focusRing}`}>
          {b.leaveIt}
        </Link>
      </div>
    </div>
  );
}

/** Fills the funds in order, each up to what it holds, until the overspend is covered. */
function prefill(funds: Fund[], overPence: number, text: (pence: number) => string): Record<string, string> {
  const out: Record<string, string> = {};
  let left = overPence;
  for (const f of funds) {
    if (left <= 0) break;
    const take = Math.min(left, f.balancePence);
    if (take <= 0) continue;
    out[f.id] = text(take);
    left -= take;
  }
  return out;
}
