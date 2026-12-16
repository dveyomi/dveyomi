"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useI18n } from "@/i18n/client";
import { coverOverspendAction } from "@/app/(app)/budget/cover/actions";
import { Button, Icon, IconCircle, ScreenHeader, SummaryCard, TextInput, focusRing, type CircleTone, type IconName } from "@/components/ds";
import { parseColour } from "./categoryIcon";
import { fundIcon } from "./SavingTab";

type Fund = { id: string; name: string; balancePence: number; icon: string | null; colour: string | null; kind: "saving" | "trip" };
/** `leftPence` is the category's money left; `sparePence` is that less its bills still due (what it can give). */
type Category = { id: string; name: string; icon: IconName; tone: CircleTone; leftPence: number; sparePence: number };

type Props = {
  /** The categories over their own budget, most over first: together, what this screen covers. */
  over: { name: string; overPence: number }[];
  /** Categories in this budget with money to spare after their bills still due: wants, then needs, largest first. */
  categories: Category[];
  /** Saving funds with money in them. */
  funds: Fund[];
};

/** `heldPence` is a category's money held for its bills still due (0 for a fund). */
type Source = { key: string; kind: "category" | "fund"; name: string; icon: IconName; tone: CircleTone; maxPence: number; heldPence: number };

/**
 * D13 Cover the overspend (from D10 Move money): the amount in red, then every category with money
 * left and every saving fund, each with an amount (filled in, categories first, until it is covered)
 * and "All covered" once they add up. Move takes them all in one go: a category's amount goes down,
 * a fund's money comes into this budget, and the over categories go up. "Leave it" goes back and lets
 * it come off the next budget at the review. Built from F6b.
 */
export function CoverOverspend({ over, categories, funds }: Props) {
  const { m, fmt } = useI18n();
  const b = m.budget;
  const overPence = over.reduce((sum, o) => sum + o.overPence, 0);
  const sources: Source[] = [
    ...categories.map((c) => ({
      key: c.id,
      kind: "category" as const,
      name: c.name,
      icon: c.icon,
      tone: c.tone,
      maxPence: c.sparePence,
      heldPence: Math.max(0, c.leftPence - c.sparePence),
    })),
    ...funds.map((f) => ({ key: f.id, kind: "fund" as const, name: f.name, icon: fundIcon(f), tone: parseColour(f.colour) ?? 3, maxPence: f.balancePence, heldPence: 0 })),
  ];
  const [texts, setTexts] = useState<Record<string, string>>(() => prefill(sources, overPence, fmt.money));
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const amounts = sources.map((s) => {
    const pence = fmt.parseOptional(texts[s.key] ?? "");
    return { source: s, pence, bad: pence === null || pence < 0 || pence > s.maxPence };
  });
  const valid = amounts.every((a) => !a.bad);
  const given = amounts.reduce((sum, a) => sum + (a.pence ?? 0), 0);
  const remaining = overPence - given;

  function move() {
    start(async () => {
      const parts = amounts
        .filter((a) => (a.pence ?? 0) > 0)
        .map((a) => (a.source.kind === "category" ? { categoryId: a.source.key, amountPence: a.pence! } : { fundId: a.source.key, amountPence: a.pence! }));
      const result = await coverOverspendAction(parts);
      if (result?.error) setError(result.error);
    });
  }

  const problem = (s: Source, pence: number | null) =>
    pence === null || pence < 0
      ? m.validation.amountOptional[fmt.currency]
      : s.kind === "fund"
        ? m.errors.withdrawTooMuch(fmt.money(s.maxPence))
        : s.heldPence > 0
          ? b.categorySpare(s.name, fmt.money(s.maxPence), fmt.money(s.heldPence))
          : b.categoryShort(fmt.money(s.maxPence));
  // A category with bills still due offers only what's spare after them, and says so (the Budget tab shows its money left).
  const aside = (s: Source, pence: number | null) =>
    s.kind === "fund"
      ? b.savedOf(fmt.moneyTrim(s.maxPence))
      : s.heldPence > 0
        ? b.spareAfterBills(fmt.money(s.maxPence))
        : pence === s.maxPence
          ? b.allLeft(fmt.money(s.maxPence))
          : b.coverLeft(fmt.money(s.maxPence));

  return (
    <div className="flex min-h-dvh flex-col gap-4 pb-6" aria-busy={pending || undefined}>
      <ScreenHeader kind="back" backHref="/budget" title={b.coverTitle} />
      <SummaryCard
        label={b.categoriesOverByTitle}
        amountPence={overPence}
        amountTone="over"
        line={over.length > 0 ? <span className="text-caption text-muted">{over.map((o) => b.coverOverLine(o.name, fmt.money(o.overPence))).join(" · ")}</span> : undefined}
      />

      {sources.length === 0 ? (
        <p className="rounded-lg bg-card p-4 text-label text-muted shadow-card">{b.nothingToCover}</p>
      ) : (
        <section aria-labelledby="cover-from" className="rounded-lg bg-card px-4 py-1 shadow-card">
          <h2 id="cover-from" className="flex min-h-12 items-center text-heading font-semibold">
            {b.takeItFrom}
          </h2>
          {amounts.map(({ source, pence, bad }) => (
            <div key={source.key} className="flex flex-col gap-2.5 border-b border-border py-3">
              <span className="flex items-center gap-3 text-row font-medium">
                <IconCircle icon={source.icon} tone={source.tone} />
                {source.name}
              </span>
              <TextInput
                label={source.name}
                inputMode="decimal"
                autoComplete="off"
                value={texts[source.key] ?? ""}
                placeholder={fmt.moneyTrim(0)}
                error={bad ? problem(source, pence) : undefined}
                onChange={(e) => setTexts((t) => ({ ...t, [source.key]: e.target.value }))}
                aside={aside(source, pence)}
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
        {sources.length > 0 ? (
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

/** Fills the sources in order (categories, then funds), each up to what it holds, until the overspend is covered. */
function prefill(sources: Source[], overPence: number, text: (pence: number) => string): Record<string, string> {
  const out: Record<string, string> = {};
  let left = overPence;
  for (const s of sources) {
    if (left <= 0) break;
    const take = Math.min(left, s.maxPence);
    if (take <= 0) continue;
    out[s.key] = text(take);
    left -= take;
  }
  return out;
}
