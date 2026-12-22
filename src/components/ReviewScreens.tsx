"use client";

import type { FreedLine, LeftoverSource } from "@/lib/calc/leftover";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useI18n } from "@/i18n/client";
import {
  Button,
  Icon,
  IconCircle,
  LeftoverLine,
  LeftoverRow,
  ListRow,
  QuestionCard,
  ScreenHeader,
  SegmentedControl,
  SummaryCard,
  TextInput,
  Tip,
  Toast,
  focusRing,
  type CircleTone,
  type IconName,
  FormError,
} from "@/components/ds";
import Link from "next/link";
import { categoryIcon, categorySeries, parseColour } from "./categoryIcon";
import { fundIcon } from "./SavingTab";
import type { CategoryFigure, Period } from "@/lib/calc";
import type {
  OutcomeMove,
  RaiseSuggestion,
  Review,
  SplitPart,
} from "@/lib/data/review";
import type { CategoryRow } from "@/lib/data/types";
import type { LeftoverChoice } from "@/lib/validation/review";

type Fund = Review["funds"][number];
type Result = { error: string } | undefined | void;

const ANALYTICS = "/expenses?view=analytics";

/** Header of every review screen: Back, "Budget review" and the budget's dates. */
function ReviewHeader({
  title,
  period,
  backHref,
}: {
  title: string;
  period: Period;
  backHref: string;
}) {
  const { fmt } = useI18n();
  return (
    <ScreenHeader
      kind="back"
      backHref={backHref}
      title={title}
      subtitle={fmt.periodRange(period.start, period.end)}
    />
  );
}

type QuestionProps = {
  periodId: string;
  period: Period;
  /** The whole result: left over (above zero) or over budget (below). */
  resultPence: number;
  spentPence: number;
  poolPence: number;
  categories: CategoryRow[];
  figures: CategoryFigure[];
  funds: Fund[];
  suggestions: RaiseSuggestion[];
  /** Records the choice (null: nothing to move, only marked reviewed). */
  record: (choice: LeftoverChoice | null) => Promise<Result>;
  /** "split" when coming back from D9d: Split it stays picked (D9s). */
  initialChoice?: string;
  /** Where the left-over came from (R130), and each paused payment's part of freed_by_pause. */
  sources?: LeftoverSource[];
  freed?: FreedLine[];
};

/**
 * D9 Budget review: the question card (R16) asking where the rest goes, Next budget (Default), the
 * first saving fund (Suggested) or Split it (D9s, whose button opens D9d); Decide later keeps it in the
 * new budget and goes back. An overspend asks where it comes from. Then how each category did.
 */
export function ReviewQuestion(props: QuestionProps) {
  const {
    period,
    resultPence,
    spentPence,
    poolPence,
    funds,
    record,
    initialChoice,
    sources = [],
    freed = [],
  } = props;
  const { m, fmt } = useI18n();
  const r = m.review;
  const router = useRouter();
  const [choice, setChoice] = useState(
    initialChoice === "split" && resultPence > 0 ? "split" : "next",
  );
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const savingFunds = funds.filter((f) => f.kind === "saving");
  const suggested = savingFunds[0] ?? null;
  const amount = fmt.money(Math.abs(resultPence));
  const context = r.youSpentOf(fmt.money(spentPence), fmt.money(poolPence));
  // R130: where the left-over came from, in the board's order; paused payments one line each; no £0 line.
  const order = [
    "unspent_categories",
    "freed_by_pause",
    "previously_unassigned",
  ] as const;
  const lines = order.flatMap((kind) => {
    const source = sources.find((s) => s.kind === kind);
    if (!source || source.amountPence <= 0) return [];
    if (kind === "freed_by_pause" && freed.length > 0)
      return freed
        .filter((f) => f.pence > 0)
        .map((f) => ({ label: r.freedBy(f.name), pence: f.pence }));
    return [{ label: r.sources[kind], pence: source.amountPence }];
  });

  function send(c: LeftoverChoice | null) {
    start(async () => {
      const result = await record(c);
      if (result && result.error) setError(result.error);
    });
  }

  let card;
  if (resultPence > 0) {
    const choices = [
      { id: "next", label: r.nextBudget, tag: "Default" as const },
      ...(suggested
        ? [
            {
              id: suggested.id,
              label: suggested.name,
              tag: "Suggested" as const,
            },
          ]
        : []),
      { id: "split", label: r.splitIt },
    ];
    const fund = funds.find((f) => f.id === choice);
    card = (
      <QuestionCard
        label={r.leftOverLabel}
        amountPence={resultPence}
        context={context}
        lines={lines}
        linesLabel={r.sourcesLabel}
        question={r.whereRest}
        choices={choices}
        value={choice}
        onChange={setChoice}
        primary={
          choice === "split"
            ? {
                label: r.splitAmount(amount),
                onClick: () => router.push("/review/split"),
              }
            : fund
              ? {
                  label: r.moveTo(amount, fund.name),
                  onClick: () => send({ destination: "fund", fundId: fund.id }),
                }
              : {
                  label: r.carryOver(amount),
                  onClick: () => send({ destination: "next_period" }),
                }
        }
        onDecideLater={() => router.push("/budget")}
      />
    );
  } else if (resultPence < 0) {
    const choices = [
      { id: "next", label: r.nextBudget, tag: "Default" as const },
      ...savingFunds.map((f) => ({ id: f.id, label: f.name })),
    ];
    const fund = funds.find((f) => f.id === choice);
    card = (
      <QuestionCard
        label={r.overByLabel}
        amountPence={-resultPence}
        context={context}
        question={r.whereFrom}
        choices={choices}
        value={choice}
        onChange={setChoice}
        primary={
          fund
            ? {
                label: r.coverFrom(amount, fund.name),
                onClick: () => send({ destination: "fund", fundId: fund.id }),
              }
            : {
                label: r.takeFromNext(amount),
                onClick: () => send({ destination: "next_period" }),
              }
        }
        onDecideLater={() => router.push("/budget")}
      />
    );
  } else {
    card = (
      <section className="flex flex-col gap-3 rounded-lg bg-card p-4 shadow-card">
        <p className="text-caption text-muted">{context}</p>
        <p className="text-row">{r.nothingLeftLine}</p>
        <Button
          size="card"
          variant="primary"
          onClick={() => send(null)}
          className="w-full"
        >
          {r.confirm}
        </Button>
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-4" aria-busy={pending || undefined}>
      <ReviewHeader title={r.screenTitle} period={period} backHref="/budget" />
      {card}
      {error ? <FormError>{error}</FormError> : null}
      <CategoriesDid
        categories={props.categories}
        figures={props.figures}
        suggestions={props.suggestions}
      />
    </div>
  );
}

/** "How each category did": every budgeted category's spent of budget, left or over, and a raise tip under one that went over. */
function CategoriesDid({
  categories,
  figures,
  suggestions,
}: {
  categories: CategoryRow[];
  figures: CategoryFigure[];
  suggestions: RaiseSuggestion[];
}) {
  const { m, fmt } = useI18n();
  const r = m.review;
  const colours = categorySeries(categories);
  const byId = new Map(categories.map((c) => [c.id, c]));
  const rows = figures.filter((f) => byId.has(f.categoryId));
  if (rows.length === 0) return null;
  return (
    <section
      aria-labelledby="how-each-did"
      className="rounded-lg bg-card px-4 py-1 shadow-card"
    >
      <div className="flex min-h-12 items-center justify-between">
        <h2 id="how-each-did" className="text-heading font-semibold">
          {r.howEachDid}
        </h2>
        <Link
          href={ANALYTICS}
          className={`-mr-2 flex min-h-icon-button items-center rounded-pill px-2 text-row font-semibold text-accent-fg ${focusRing}`}
        >
          {m.ds.seeAll}
        </Link>
      </div>
      <div>
        {rows.map((f) => {
          const c = byId.get(f.categoryId)!;
          const tip =
            f.overPence > 0
              ? suggestions.find((s) => s.categoryId === f.categoryId)
              : undefined;
          return (
            <div
              key={f.categoryId}
              className="border-b border-border last:border-b-0"
            >
              <ListRow
                icon={
                  <IconCircle
                    icon={categoryIcon(c)}
                    tone={colours.get(c.id) ?? 1}
                  />
                }
                title={c.name}
                detail={
                  <span className="tabular-nums">
                    {r.spentOfCategory(
                      fmt.money(f.spentPence),
                      fmt.money(f.allocatedPence),
                    )}
                  </span>
                }
                amount={
                  f.overPence > 0
                    ? m.budget.over(fmt.money(f.overPence))
                    : m.budget.left(fmt.money(f.leftPence))
                }
                amountTone={f.overPence > 0 ? "over" : "left"}
              />
              {tip ? (
                <div className="pb-3">
                  <Tip
                    tone="amber"
                    action={{
                      label: r.usePlan(fmt.moneyTrim(tip.suggestedPence)),
                      href: `/budget/edit?from=review&category=${tip.categoryId}&amount=${tip.suggestedPence}`,
                    }}
                  >
                    {r.tipOver(
                      c.name,
                      fmt.moneyTrim(f.overPence),
                      fmt.moneyTrim(tip.suggestedPence),
                    )}
                  </Tip>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}

type OutcomeProps = {
  outcome: {
    periodId: string;
    period: Period;
    spentPence: number;
    totalPence: number;
    leftoverPence: number;
    moves: OutcomeMove[];
    canUndo: boolean;
    categories: CategoryRow[];
    figures: CategoryFigure[];
    suggestions: RaiseSuggestion[];
  };
  /** Right after choosing (D9c): the green line and a toast with Undo. Later (D9r): a quiet row. */
  justDone: boolean;
  undo: () => Promise<Result>;
};

/** D9c / D9r: what was spent, where the leftover went, and how each category did. */
export function ReviewOutcomeView({ outcome, justDone, undo }: OutcomeProps) {
  const { m, fmt } = useI18n();
  const r = m.review;
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const amount = fmt.money(Math.abs(outcome.leftoverPence));
  const { line, toast, where } = describe(
    outcome.moves,
    outcome.leftoverPence,
    amount,
    r,
  );

  return (
    <div className="flex flex-col gap-4" aria-busy={pending || undefined}>
      <ReviewHeader
        title={r.screenTitle}
        period={outcome.period}
        backHref="/budget"
      />
      <SummaryCard
        label={r.youSpent}
        amountPence={outcome.spentPence}
        line={
          <span className="text-caption text-muted">
            {r.ofRange(
              fmt.money(outcome.totalPence),
              fmt.periodRange(outcome.period.start, outcome.period.end),
            )}
          </span>
        }
      >
        {outcome.leftoverPence === 0 ? null : justDone &&
          outcome.leftoverPence > 0 ? (
          <LeftoverLine>{line}</LeftoverLine>
        ) : (
          <LeftoverRow
            amountPence={Math.abs(outcome.leftoverPence)}
            label={outcome.leftoverPence > 0 ? r.leftOverWord : r.overWord}
            where={where}
          />
        )}
      </SummaryCard>
      {error ? <FormError>{error}</FormError> : null}
      <CategoriesDid
        categories={outcome.categories}
        figures={outcome.figures}
        suggestions={outcome.suggestions}
      />
      {justDone && outcome.leftoverPence > 0 ? (
        <Toast
          // One toast per review done: a later budget's review on this same screen is a new toast.
          key={outcome.periodId}
          position="bottom"
          message={toast}
          onUndo={
            outcome.canUndo
              ? () =>
                  start(async () => {
                    const result = await undo();
                    if (result && result.error) setError(result.error);
                  })
              : undefined
          }
        />
      ) : null}
    </div>
  );
}

function describe(
  moves: OutcomeMove[],
  leftoverPence: number,
  amount: string,
  r: ReturnType<typeof useI18n>["m"]["review"],
) {
  if (leftoverPence < 0) {
    const fund = moves.find((mv) => mv.destination === "fund");
    return {
      line: "",
      toast: "",
      where: fund?.fundName ? r.whereCovered(fund.fundName) : r.whereTaken,
    };
  }
  if (moves.length > 1)
    return {
      line: r.splitLine(amount),
      toast: r.splitToast(amount),
      where: r.whereSplit,
    };
  const fund = moves.find((mv) => mv.destination === "fund");
  if (fund?.fundName)
    return {
      line: r.movedLine(amount, fund.fundName),
      toast: r.movedToast(amount, fund.fundName),
      where: r.whereMoved(fund.fundName),
    };
  return {
    line: r.carriedLine(amount),
    toast: r.carriedToast(amount),
    where: r.whereCarried,
  };
}

type SplitProps = {
  periodId: string;
  period: Period;
  totalPence: number;
  funds: Fund[];
  /** Records the split: the total the page showed and each part. */
  split: (shownPence: number, parts: SplitPart[]) => Promise<Result>;
};

type Mode = "amount" | "percent";

/**
 * D9d Split it (built from F6b): the leftover, then the next budget and each fund with an amount (or a
 * percentage) and its share. What isn't given to a fund stays in the next budget; more than was left
 * over can't be split.
 */
export function LeftoverSplit({
  period,
  totalPence,
  funds,
  split,
}: SplitProps) {
  const { m, fmt } = useI18n();
  const r = m.review;
  const keys = ["next", ...funds.map((f) => f.id)];
  const [mode, setMode] = useState<Mode>("amount");
  const [texts, setTexts] = useState<Record<string, string>>(() => ({
    next: fmt.money(totalPence),
  }));
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const amounts = toPence(keys, texts, mode, totalPence, fmt.parseOptional);
  const valid = keys.every((k) => amounts[k] !== null);
  const given = keys.reduce((sum, k) => sum + (amounts[k] ?? 0), 0);
  const remaining = totalPence - given;
  const share = (pence: number) =>
    `${totalPence > 0 ? Math.round((pence / totalPence) * 100) : 0}%`;

  function changeMode(next: Mode) {
    const converted: Record<string, string> = {};
    for (const k of keys) {
      const pence = amounts[k];
      if (pence === null || pence === 0) continue;
      converted[k] =
        next === "percent"
          ? String(Math.round((pence / totalPence) * 1000) / 10)
          : fmt.money(pence);
    }
    setTexts(converted);
    setMode(next);
  }

  function submit() {
    const parts: SplitPart[] = [
      {
        fundId: null,
        amountPence: (amounts.next ?? 0) + Math.max(0, remaining),
      },
    ];
    for (const f of funds)
      if ((amounts[f.id] ?? 0) > 0)
        parts.push({ fundId: f.id, amountPence: amounts[f.id]! });
    start(async () => {
      const result = await split(
        totalPence,
        parts.filter((p) => p.amountPence > 0),
      );
      if (result && result.error) setError(result.error);
    });
  }

  const rows: {
    key: string;
    name: string;
    icon: IconName;
    tone: CircleTone;
  }[] = [
    { key: "next", name: r.nextBudget, icon: "calendar", tone: "brand" },
    ...funds.map((f) => ({
      key: f.id,
      name: f.name,
      icon: f.kind === "trip" ? ("plane" as const) : fundIcon(f),
      tone: f.kind === "trip" ? ("sky" as const) : (parseColour(f.colour) ?? 3),
    })),
  ];

  return (
    <div
      className="flex min-h-dvh flex-col gap-4 pb-6"
      aria-busy={pending || undefined}
    >
      <ReviewHeader
        title={r.splitTitle}
        period={period}
        backHref="/review?choice=split"
      />
      <SummaryCard
        label={r.leftOverLabel}
        amountPence={totalPence}
        line={<span className="text-caption text-muted">{r.splitStays}</span>}
      />
      <section className="flex flex-col gap-3 rounded-lg bg-card p-4 shadow-card">
        <h2 className="text-heading font-semibold">{r.splitAcross}</h2>
        <SegmentedControl
          label={r.splitHow}
          size="card"
          value={mode}
          onChange={changeMode}
          options={[
            { value: "amount", label: r.byAmount },
            { value: "percent", label: r.byPercent },
          ]}
        />
        <div>
          {rows.map((row) => (
            <div
              key={row.key}
              className="flex flex-col gap-2.5 border-b border-border py-3"
            >
              <span className="flex items-center gap-3 text-row font-medium">
                <IconCircle icon={row.icon} tone={row.tone} />
                {row.name}
              </span>
              <TextInput
                label={row.name}
                inputMode="decimal"
                autoComplete="off"
                value={texts[row.key] ?? ""}
                placeholder={mode === "amount" ? fmt.moneyTrim(0) : "0%"}
                onChange={(e) =>
                  setTexts((t) => ({ ...t, [row.key]: e.target.value }))
                }
                aside={
                  mode === "amount"
                    ? r.shareOf(
                        share(amounts[row.key] ?? 0),
                        fmt.money(totalPence),
                      )
                    : fmt.money(amounts[row.key] ?? 0)
                }
              />
            </div>
          ))}
          <p
            className={`flex min-h-12 items-center justify-between gap-2 text-label ${remaining === 0 && valid ? "text-positive-fg" : remaining < 0 || !valid ? "text-danger-fg" : "text-warning-fg"}`}
          >
            {remaining === 0 && valid ? (
              <>
                <span className="flex items-center gap-1.5">
                  <Icon name="check" size="sm" />
                  {r.allSplit}
                </span>
                <span className="tabular-nums">
                  {r.allSplitFigure(fmt.money(totalPence))}
                </span>
              </>
            ) : remaining < 0 ? (
              <span>{r.tooMuch(fmt.money(-remaining))}</span>
            ) : (
              <span>{r.staysInNext(fmt.money(remaining))}</span>
            )}
          </p>
        </div>
      </section>
      {error ? <FormError>{error}</FormError> : null}
      <div className="mt-auto">
        <Button
          size="bottom"
          variant="primary"
          disabled={pending || !valid || remaining < 0}
          onClick={submit}
        >
          {r.splitAmount(fmt.money(totalPence))}
        </Button>
      </div>
    </div>
  );
}

/** Each row's pence: typed amounts, or percentages of the total (the last rounding goes to the largest share). */
function toPence(
  keys: string[],
  texts: Record<string, string>,
  mode: Mode,
  totalPence: number,
  parse: (t: string) => number | null,
): Record<string, number | null> {
  const out: Record<string, number | null> = {};
  if (mode === "amount") {
    for (const k of keys) {
      const v = parse(texts[k] ?? "");
      out[k] = v === null || v < 0 ? null : v;
    }
    return out;
  }
  const pct: Record<string, number> = {};
  for (const k of keys) {
    const t = (texts[k] ?? "").trim().replace("%", "");
    const v = t === "" ? 0 : Number(t);
    if (!Number.isFinite(v) || v < 0) out[k] = null;
    else pct[k] = v;
  }
  const exact = Object.entries(pct).map(([k, p]) => ({
    k,
    raw: (totalPence * p) / 100,
  }));
  const floors = exact.map((e) => ({ ...e, pence: Math.floor(e.raw) }));
  const sumPct = Object.values(pct).reduce((a, b) => a + b, 0);
  let spare =
    Math.abs(sumPct - 100) < 1e-9
      ? totalPence - floors.reduce((a, b) => a + b.pence, 0)
      : 0;
  for (const f of floors.toSorted(
    (a, b) => b.raw - Math.floor(b.raw) - (a.raw - Math.floor(a.raw)),
  )) {
    if (spare <= 0) break;
    f.pence += 1;
    spare -= 1;
  }
  for (const f of floors) out[f.k] = f.pence;
  return out;
}
