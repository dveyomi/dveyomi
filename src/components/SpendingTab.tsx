"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { useI18n } from "@/i18n/client";
import { markShortSeenAction, removeCategoryFromBudgetAction, undoRemoveCategoryFromBudgetAction } from "@/app/(app)/budget/actions";
import { undoMoveMoneyAction } from "@/app/(app)/budget/cover/actions";
import { BannerCard, Button, Chip, EmptyState, FormError, Icon, IconCircle, ListRow, PopoverMenu, SummaryCard, Tip, Toast, focusRing, rollEnd, rolledDigits } from "@/components/ds";
import type { StartsShort } from "./BudgetOverview";
import { takeBudgetToast, type MovedToast } from "./budgetToast";
import { categoryIcon, categorySeries } from "./categoryIcon";
import { DailyAmountSheet } from "./DailyAmountSheet";
import { TripBanner, type TripBannerData } from "./TripBanner";
import { displaySafeToSpend, leftToPay, overBudgetPence, pace, type BudgetSummary, type CategoryFigure, type IsoDate, type Period } from "@/lib/calc";
import type { DueItem } from "@/lib/calc";
import type { PaidItem } from "@/lib/data/recurring";
import type { RemovedFromBudget } from "@/lib/data/budgetEdit";
import type { ReviewStatus } from "@/lib/data/review";
import type { CategoryRow } from "@/lib/data/types";

export type SpendingUpcoming = { due: DueItem[]; paid: PaidItem[]; hasRules: boolean };

type Props = {
  period: Period;
  summary: BudgetSummary;
  categories: CategoryRow[];
  today: IsoDate;
  review?: ReviewStatus;
  upcoming: SpendingUpcoming;
  tripBanner?: TripBannerData | null;
  inUse: string[];
  coverablePence?: number;
  startsShort: StartsShort | null;
  /** The a-day sheet, opened from here or the pill (BudgetOverview holds it). */
  explain: boolean;
  onExplain: (open: boolean) => void;
};

/** D1r and D1m: one toast at a time, each a new one (its `id` is its key). */
type ToastState =
  | { id: number; kind: "removed"; name: string; spentPence: number; removed: RemovedFromBudget }
  | ({ id: number } & MovedToast);

let toastIds = 0;

const RECURRING = "/expenses/recurring";

/**
 * Budget › Spending (D1, D1b, D1c, D10, D11, E4): the review banner while an ended budget waits, the
 * Left to spend card (or Over budget by), and the categories. Every figure is read from `summary`.
 */
export function SpendingTab({ period, summary, categories: all, today, review, upcoming, tripBanner, inUse, coverablePence, startsShort, explain, onExplain }: Props) {
  const { m, fmt } = useI18n();
  const b = m.budget;
  const router = useRouter();
  const [toast, setToast] = useState<ToastState | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [, start] = useTransition();
  // A category removed from this budget leaves its list, though what it spent still counts (R138).
  const categories = all.filter((c) => c.removed_from === null || c.removed_from > period.start);
  const over = overBudgetPence(summary);
  // D13 fills budgeted categories only (cover_overspend), so Move money needs one of them over, and
  // something to take it from: with nothing, the box says it comes off the next budget (D10n, R137).
  const canCover = summary.categories.some((f) => !f.noBudget && f.overPence > 0) && (coverablePence === undefined || coverablePence > 0);

  const short = useStartsShort(period, startsShort);

  // D13o's Move lands here with its toast (D1m), kept for this one visit.
  useEffect(() => {
    const kept = takeBudgetToast();
    // Reading the kept toast once: it belongs to this visit.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (kept) setToast({ ...kept, id: ++toastIds });
  }, []);

  function remove(c: CategoryRow) {
    setProblem(null);
    start(async () => {
      const result = await removeCategoryFromBudgetAction(c.id);
      if ("error" in result) return setProblem(result.error);
      setToast({ id: ++toastIds, kind: "removed", name: c.name, spentPence: result.spentPence, removed: result.removed });
      router.refresh();
    });
  }

  // Undo closes the toast at once, so a failed Undo is said on the screen (R131).
  function undo(t: ToastState) {
    setProblem(null);
    start(async () => {
      const result = t.kind === "removed" ? await undoRemoveCategoryFromBudgetAction(t.removed) : await undoMoveMoneyAction({ moveId: t.moveId, categoryId: t.categoryId, amountPence: t.amountPence });
      if (result?.error) setProblem(result.error);
      router.refresh();
    });
  }
  const { perDayPence } = displaySafeToSpend(summary);
  const { elapsedShare } = pace(summary, period);
  const days = fmt.daysLeft(summary.daysLeft);
  const bills = leftToPay(upcoming.due);
  const names = new Map(categories.map((c) => [c.id, c.name]));
  const pending = review?.pending ?? null;

  const line =
    over > 0 ? (
      <span className="text-caption text-muted">{b.spentOfLine(fmt.money(summary.spentPence), fmt.money(summary.poolPence), days)}</span>
    ) : categories.length === 0 && summary.spentPence === 0 ? (
      <span className="text-caption text-muted">{b.nothingSpentLine(days)}</span>
    ) : (
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={b.perDayHow(fmt.money(perDayPence))}
        onClick={() => onExplain(true)}
        className={`-my-2.5 inline-flex min-h-icon-button items-center gap-1.5 rounded-sm ${focusRing}`}
      >
        <Bold text={b.perDayLine(fmt.money(perDayPence), days)} part={fmt.money(perDayPence)} />
        {/* ⓘ, not ›: it opens an explanation sheet, not a page (R126). */}
        <span className="text-muted" aria-hidden="true">
          <Icon name="info" size="sm" />
        </span>
      </button>
    );

  return (
    <>
      {tripBanner ? <TripBanner banner={tripBanner} /> : null}
      {pending ? (
        <BannerCard
          icon={<IconCircle icon="calendar" tone="brand" />}
          pill={
            <Chip size="read" tone="warning">
              {b.actionRequired}
            </Chip>
          }
          title={b.lastEnded}
          detail={<span className="tabular-nums">{pending.resultPence < 0 ? b.over(fmt.money(-pending.resultPence)) : b.leftOver(fmt.money(pending.resultPence))}</span>}
          action={{ label: b.review, href: "/review" }}
        />
      ) : null}

      <SummaryCard
        label={over > 0 ? b.overByTitle : b.leftToSpend}
        amountPence={over > 0 ? over : summary.leftToSpendPence}
        amountTone={over > 0 ? "over" : "default"}
        bar={{ spentPence: summary.spentPence, totalPence: summary.poolPence, elapsedShare, tone: over > 0 ? "over" : "default", ofBudget: true }}
        line={line}
        amountAside={over === 0 && short.shown ? <ShortBy pence={startsShort!.pence} after={short.roll ? rollEnd(rolledDigits(fmt.money(summary.leftToSpendPence + startsShort!.pence), fmt.money(summary.leftToSpendPence))) : undefined} onOpen={() => onExplain(true)} /> : undefined}
        amountRollFrom={over === 0 && short.roll ? summary.leftToSpendPence + startsShort!.pence : undefined}
        // Every Budget card has the bills row, the whole budget over too (D10, R137).
        bills={bills.count > 0 ? { duePence: bills.totalPence, byDate: period.end, count: bills.count, href: RECURRING } : undefined}
        invite={over === 0 && categories.length > 0 && !upcoming.hasRules ? { label: b.addBills, href: RECURRING } : undefined}
      >
        {over > 0 && canCover ? (
          <>
            <Tip tone="danger">{b.coverTip}</Tip>
            <Button size="bottom" variant="primary" href="/budget/cover">
              {b.moveMoney}
            </Button>
          </>
        ) : over > 0 && coverablePence === 0 ? (
          <Tip tone="danger">{b.nothingToMove(fmt.money(over))}</Tip>
        ) : null}
      </SummaryCard>

      {problem ? <FormError>{problem}</FormError> : null}

      <section aria-labelledby="categories-heading" className="rounded-lg bg-card px-4 py-1 shadow-card">
        <div className="flex min-h-12 items-center justify-between">
          <h2 id="categories-heading" className="text-heading font-semibold">
            {b.categoriesHeading}
          </h2>
          {categories.length > 0 ? (
            <Link href="/budget/categories/new" className={`-mr-2 flex min-h-icon-button items-center rounded-pill px-2 text-row font-semibold text-accent-fg ${focusRing}`}>
              {b.addCategory}
            </Link>
          ) : null}
        </div>
        {categories.length === 0 ? (
          <EmptyState icon="cart" title={b.noCategoriesTitle} body={b.noCategoriesBody} action={{ label: b.addCategory, href: "/budget/categories/new" }} />
        ) : (
          <CategoryList summary={summary} categories={categories} over={over > 0} upcoming={upcoming} period={period} today={today} inUse={inUse} onRemove={remove} />
        )}
      </section>

      <DailyAmountSheet
        open={explain}
        onClose={() => onExplain(false)}
        summary={summary}
        period={period}
        names={names}
        allBillsPence={bills.totalPence}
        startsShortPence={startsShort?.pence ?? 0}
      />

      {toast?.kind === "removed" ? (
        <Toast
          key={toast.id}
          message={b.removedToast(toast.name)}
          subline={b.removedToastLine(fmt.money(toast.spentPence))}
          onUndo={() => undo(toast)}
          onClose={() => setToast((t) => (t?.id === toast.id ? null : t))}
        />
      ) : toast?.kind === "moved" ? (
        <Toast
          key={toast.id}
          message={b.movedToast(fmt.money(toast.amountPence), toast.to)}
          subline={b.movedToastLine(toast.from, toast.categorySources)}
          onUndo={() => undo(toast)}
          onClose={() => setToast((t) => (t?.id === toast.id ? null : t))}
        />
      ) : null}
    </>
  );
}

const SHORT_SEEN = "pocket:short-seen";

/**
 * R113: the roll plays on the first open of a budget that starts short, once per budget per account
 * (budget_periods.short_seen_at, marked here), and "−£84.20" stays for the rest of that visit to the
 * app (this tab's sessionStorage), gone the next time it's opened.
 */
function useStartsShort(period: Period, startsShort: StartsShort | null): { shown: boolean; roll: boolean } {
  const [seenHere, setSeenHere] = useState(false);
  const first = startsShort?.firstOpen === true;
  useEffect(() => {
    if (!startsShort) return;
    const key = `${SHORT_SEEN}:${period.start}`;
    try {
      // Reading this tab's note once: was it first opened in this visit to the app?
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (window.sessionStorage.getItem(key)) setSeenHere(true);
      else if (first) window.sessionStorage.setItem(key, "1");
    } catch {
      // Without storage the line shows only on the first open.
    }
    if (first) void markShortSeenAction();
  }, [first, period.start, startsShort]);
  if (!startsShort) return { shown: false, roll: false };
  return { shown: first || seenHere, roll: first };
}

/** ST1c: the amber "−£84.20" beside Left to spend while it shows; it opens ST1e (44 target). After the roll it slides in (ST1d). */
function ShortBy({ pence, after, onOpen }: { pence: number; after?: string; onOpen: () => void }) {
  const { m, fmt } = useI18n();
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      aria-label={m.budget.startsShortSr(fmt.money(pence))}
      onClick={onOpen}
      style={after ? { animationDelay: `calc(${after} + var(--delay-short-in))` } : undefined}
      className={`${after ? "animate-short-in motion-reduce:animate-none" : ""} relative min-h-icon-button rounded-sm text-row font-semibold text-warning-fg tabular-nums ${focusRing}`}
    >
      −{fmt.money(pence)}
    </button>
  );
}

function CategoryList({
  summary,
  categories,
  over,
  upcoming,
  period,
  today,
  inUse,
  onRemove,
}: {
  summary: BudgetSummary;
  categories: CategoryRow[];
  over: boolean;
  upcoming: SpendingUpcoming;
  period: Period;
  today: IsoDate;
  inUse: string[];
  onRemove: (c: CategoryRow) => void;
}) {
  const { m, fmt } = useI18n();
  const b = m.budget;
  const colours = categorySeries(categories);
  const used = new Set(inUse);
  const figures = new Map(summary.categories.map((f) => [f.categoryId, f]));
  // Categories arrive sorted by name; over budget, the ones over come first, most over first (D10).
  const rows = categories.map((c) => ({ c, f: figures.get(c.id) ?? null }));
  if (over) rows.sort((x, y) => (y.f?.overPence ?? 0) - (x.f?.overPence ?? 0) || (y.f?.leftPence ?? 0) - (x.f?.leftPence ?? 0));

  return (
    <div>
      {rows.map(({ c, f }) => {
        const colour = colours.get(c.id) ?? 1;
        const icon = <IconCircle icon={categoryIcon(c)} tone={colour} />;
        const menu = (
          <PopoverMenu
            label={b.moreFor(c.name)}
            title={c.name}
            items={[
              { label: m.category.edit, icon: "edit", href: `/budget/${c.id}/edit` },
              // D13o: the same menu for every category, over or not (D2, D2o).
              { label: b.moveMoney, icon: "move", href: `/budget/cover?category=${c.id}` },
              // Never both (R138): a category with anything logged leaves the budget; one with nothing is deleted.
              used.has(c.id)
                ? { label: m.category.removeFromBudget, icon: "remove", onSelect: () => onRemove(c), tone: "danger" }
                : { label: m.category.deleteCategory, icon: "trash", href: `/budget/${c.id}?delete=1`, tone: "danger" },
            ]}
          />
        );
        if (!f || f.noBudget) {
          return (
            <ListRow
              key={c.id}
              icon={icon}
              title={c.name}
              detail={b.noBudgetSpent(fmt.moneyTrim(f?.spentPence ?? 0))}
              href={`/budget/${c.id}`}
              trailing={menu}
            />
          );
        }
        if (over) {
          return (
            <ListRow
              key={c.id}
              icon={icon}
              title={c.name}
              detail={<span className="tabular-nums">{b.rowSpentOf(fmt.money(f.spentPence), fmt.money(f.allocatedPence))}</span>}
              amount={f.overPence > 0 ? b.over(fmt.money(f.overPence)) : b.left(fmt.money(f.leftPence))}
              amountTone={f.overPence > 0 ? "over" : "default"}
              href={`/budget/${c.id}`}
              trailing={menu}
            />
          );
        }
        const spentShare = f.allocatedPence > 0 ? Math.min(100, (f.spentPence / f.allocatedPence) * 100) : f.spentPence > 0 ? 100 : 0;
        // Over its limit, the budget not (D1o): "⚠ £12.40 over" in red, an icon and a word (R12), and "£172.40 of £160".
        return (
          <ListRow
            key={c.id}
            icon={icon}
            title={c.name}
            amount={
              f.overPence > 0 ? (
                <span className="inline-flex items-center gap-1">
                  <Icon name="alert" size="sm" />
                  {b.over(fmt.money(f.overPence))}
                </span>
              ) : (
                b.left(fmt.money(f.leftPence))
              )
            }
            amountTone={f.overPence > 0 ? "over" : "default"}
            bar={{ valuePercent: spentShare, size: "row", colour, tone: f.overPence > 0 ? "over" : "default" }}
            detail={
              f.overPence > 0 ? (
                <span className="tabular-nums">{b.rowSpentOf(fmt.money(f.spentPence), fmt.moneyTrim(f.allocatedPence))}</span>
              ) : (
                <RowLine figure={f} upcoming={upcoming} period={period} today={today} />
              )
            }
            href={`/budget/${c.id}`}
            trailing={menu}
          />
        );
      })}
    </div>
  );
}

/**
 * The line under a category's bar (D1, D1b): its recurring payments still due ("£22.98 left to pay ·
 * Spotify, Netflix", or one: "of £950 · Rent due 1 Jan"), a single payment that used it all ("£950
 * paid on 1 Dec"), "of £40 · nothing spent yet" after the first day, or "of £400".
 */
function RowLine({ figure, upcoming, period, today }: { figure: CategoryFigure; upcoming: SpendingUpcoming; period: Period; today: IsoDate }) {
  const { m, fmt } = useI18n();
  const b = m.budget;
  const due = upcoming.due.filter((d) => d.categoryId === figure.categoryId);
  const paid = upcoming.paid.filter((p) => p.categoryId === figure.categoryId);
  const of = b.rowOf(fmt.moneyTrim(figure.allocatedPence));
  if (due.length === 1 && paid.length === 0) return <>{`${of} · ${b.rowDue(due[0].name, fmt.dayMonth(due[0].date))}`}</>;
  if (due.length > 0) {
    const total = fmt.moneyTrim(due.reduce((sum, d) => sum + d.pence, 0));
    const list = [...new Set(due.map((d) => d.name))].join(", ");
    return <>{figure.spentPence > 0 ? b.rowLeftToPay(total, list) : b.rowToPay(total, list)}</>;
  }
  if (paid.length === 1 && figure.leftPence === 0 && figure.spentPence === paid[0].pence) {
    return <>{b.rowPaidOn(fmt.moneyTrim(paid[0].pence), fmt.dayMonth(paid[0].date))}</>;
  }
  if (figure.spentPence === 0 && today > period.start) return <>{`${of} · ${b.rowNothingSpent}`}</>;
  return <>{of}</>;
}

/** A sentence with one part in 600, wherever the language puts it. */
function Bold({ text, part }: { text: string; part: string }) {
  const at = text.indexOf(part);
  if (at < 0) return <span>{text}</span>;
  return (
    <span>
      {text.slice(0, at)}
      <b className="font-semibold tabular-nums">{part}</b>
      {text.slice(at + part.length)}
    </span>
  );
}
