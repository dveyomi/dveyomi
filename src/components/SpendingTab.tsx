"use client";

import Link from "next/link";
import { useState } from "react";
import { useI18n } from "@/i18n/client";
import { BannerCard, Button, Chip, EmptyState, Icon, IconCircle, ListRow, PopoverMenu, SummaryCard, Tip, focusRing } from "@/components/ds";
import { categoryIcon, categorySeries } from "./categoryIcon";
import { DailyAmountSheet } from "./DailyAmountSheet";
import { TripBanner, type TripBannerData } from "./TripBanner";
import { displaySafeToSpend, leftToPay, overBudgetPence, pace, type BudgetSummary, type CategoryFigure, type IsoDate, type Period } from "@/lib/calc";
import type { DueItem } from "@/lib/calc";
import type { PaidItem } from "@/lib/data/recurring";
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
};

const RECURRING = "/expenses/recurring";

/**
 * Budget › Spending (D1, D1b, D1c, D10, D11, E4): the review banner while an ended budget waits, the
 * Left to spend card (or Over budget by), and the categories. Every figure is read from `summary`.
 */
export function SpendingTab({ period, summary, categories, today, review, upcoming, tripBanner }: Props) {
  const { m, fmt } = useI18n();
  const b = m.budget;
  const [sheet, setSheet] = useState(false);
  const over = overBudgetPence(summary);
  // D13 fills budgeted categories only (cover_overspend), so Move money needs one of them over.
  const canCover = summary.categories.some((f) => !f.noBudget && f.overPence > 0);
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
        onClick={() => setSheet(true)}
        className={`-my-2.5 inline-flex min-h-icon-button items-center gap-1 rounded-sm ${focusRing}`}
      >
        <Bold text={b.perDayLine(fmt.money(perDayPence), days)} part={fmt.money(perDayPence)} />
        <span className="text-muted" aria-hidden="true">
          <Icon name="chevron-right" size="sm" />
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
        bar={{ spentPence: summary.spentPence, totalPence: summary.poolPence, elapsedShare, tone: over > 0 ? "over" : "default" }}
        line={line}
        bills={over === 0 && bills.count > 0 ? { duePence: bills.totalPence, byDate: period.end, count: bills.count, href: RECURRING } : undefined}
        invite={over === 0 && categories.length > 0 && !upcoming.hasRules ? { label: b.addBills, href: RECURRING } : undefined}
      >
        {over > 0 && canCover ? (
          <>
            <Tip tone="danger">{b.coverTip}</Tip>
            <Button size="bottom" variant="primary" href="/budget/cover">
              {b.moveMoney}
            </Button>
          </>
        ) : null}
      </SummaryCard>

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
          <CategoryList summary={summary} categories={categories} over={over > 0} upcoming={upcoming} period={period} today={today} />
        )}
      </section>

      <DailyAmountSheet open={sheet} onClose={() => setSheet(false)} summary={summary} period={period} names={names} allBillsPence={bills.totalPence} />
    </>
  );
}

function CategoryList({
  summary,
  categories,
  over,
  upcoming,
  period,
  today,
}: {
  summary: BudgetSummary;
  categories: CategoryRow[];
  over: boolean;
  upcoming: SpendingUpcoming;
  period: Period;
  today: IsoDate;
}) {
  const { m, fmt } = useI18n();
  const b = m.budget;
  const colours = categorySeries(categories);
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
              { label: m.category.deleteCategory, icon: "trash", href: `/budget/${c.id}?delete=1`, tone: "danger" },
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
        return (
          <ListRow
            key={c.id}
            icon={icon}
            title={c.name}
            amount={f.overPence > 0 ? b.over(fmt.money(f.overPence)) : b.left(fmt.money(f.leftPence))}
            amountTone={f.overPence > 0 ? "over" : "default"}
            bar={{ valuePercent: spentShare, size: "row", colour, tone: f.overPence > 0 ? "over" : "default" }}
            detail={<RowLine figure={f} upcoming={upcoming} period={period} today={today} />}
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
