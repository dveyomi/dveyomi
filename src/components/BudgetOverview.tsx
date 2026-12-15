"use client";

import { TripBanner, type TripBannerData } from "./TripBanner";
import Link from "next/link";
import { useI18n } from "@/i18n/client";
import { AllocationRow } from "@/components/AllocationRow";
import { BudgetTabs, type BudgetTab } from "@/components/BudgetTabs";
import { CategoryMenu } from "@/components/CategoryMenu";
import { categoryIcon, categorySeries } from "@/components/categoryIcon";
import { SavedNotice, type SavedNoticeKind } from "@/components/SavedNotice";
import { DebtsTab } from "./DebtsTab";
import { looksLikeDebt } from "@/lib/calc";
import type { DebtsView } from "@/lib/data/debts";
import { SavingTab } from "@/components/SavingTab";
import { UnassignedNudge } from "@/components/UnassignedNudge";
import { BudgetSummaryCard } from "@/components/BudgetSummaryCard";
import { ButtonLink, Card, EmptyState, Notice } from "@/components/ui";
import { focusRing } from "@/components/ui/focus";
import {
  type BudgetSummary,
  type IsoDate,
  type Period,
} from "@/lib/calc";
import type { SavingView } from "@/lib/data/funds";
import type { ReviewStatus } from "@/lib/data/review";
import type { CategoryRow } from "@/lib/data/types";

type BudgetOverviewProps = {
  period: Period;
  summary: BudgetSummary | null;
  categories: CategoryRow[];
  tab: BudgetTab;
  /** The Debts tab: debts still being paid and those paid off. */
  debts?: DebtsView;
  /** The Saving tab's funds and waiting savings. */
  saving: SavingView;
  /** The user's today, for dating money added to a fund. */
  today: IsoDate;
  /** A confirmation after returning from the editor, the ⋯ menu or the review. */
  notice?: SavedNoticeKind;
  /** An ended period waiting for review, leftovers carried in, and the unassigned nudge. */
  review?: ReviewStatus;
  /** Recurring payments left to pay this budget, for the summary card's last row. */
  upcoming?: { totalPence: number; count: number; lastDate: IsoDate | null; hasRules: boolean };
  /** While away: the trip's banner, at the top. */
  tripBanner?: TripBannerData | null;
};

const groups = [
  { key: "need", kind: "need" },
  { key: "want", kind: "want" },
  { key: "none", kind: null },
] as const;

/** The Budget tab (§5.4). Every figure is read from `summary`; nothing is worked out here. */
export function BudgetOverview({ period, summary, categories, tab, saving, debts = { debts: [], cleared: [] }, today, notice, review, upcoming, tripBanner }: BudgetOverviewProps) {
  const debtCategoryId = categories.find((c) => looksLikeDebt(c.name))?.id ?? null;
  const categoryNames = new Map(categories.map((c) => [c.id, c.name]));
  const { fmt, m } = useI18n();
  const b = m.budget;
  if (!summary) {
    return (
      <Card>
        <EmptyState
          icon="chart"
          title={b.setUpTitle}
          body={b.setUpBody}
          action={
            <ButtonLink href="/onboarding" variant="primary">
              {b.setUpTitle}
            </ButtonLink>
          }
        />
      </Card>
    );
  }

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-5">
      <section aria-label={b.thisPeriod} className="flex flex-col gap-4 lg:sticky lg:top-8 lg:col-span-2">
        {tripBanner ? <TripBanner banner={tripBanner} /> : null}
        <SavedNotice notice={notice} />
        {review?.pending ? (
          <Notice tone="neutral">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p>{b.ended(review.pending.monthLabel)}</p>
              <ButtonLink href="/review" variant="primary">
                {b.reviewIt}
              </ButtonLink>
            </div>
          </Notice>
        ) : null}
        {review?.nudgePence ? <UnassignedNudge amountPence={review.nudgePence} /> : null}
        <BudgetSummaryCard summary={summary} period={period} upcoming={upcoming} categoryNames={categoryNames}>
          {review && (review.carried.length > 0 || review.adjustments.length > 0) ? (
            <div className="flex flex-col gap-1">
              {review.carried.map((c, i) => (
                <p key={i} className="text-caption text-muted">
                  {b.carried(fmt.money(c.amountPence), c.fromLabel)}
                </p>
              ))}
              {review.adjustments.map((a) => (
                <p key={`${a.kind}-${a.label}`} className="text-caption text-muted">
                  {a.kind === "late_change"
                    ? `${a.label}: ${fmt.signedMoney(a.amountPence)}`
                    : a.kind === "overspend"
                      ? `${a.label} ${fmt.signedMoney(a.amountPence)}`
                      : `${fmt.signedMoney(a.amountPence)} ${a.label}`}
                </p>
              ))}
            </div>
          ) : null}
        </BudgetSummaryCard>

        {summary.overAllocatedPence > 0 ? (
          <Notice tone="danger">
            <p>
              {b.overAllocated(fmt.money(summary.overAllocatedPence))}
            </p>
          </Notice>
        ) : null}
      </section>

      <div className="lg:col-span-3">
        <BudgetTabs
          initial={tab}
          spending={<SpendingPanel summary={summary} categories={categories} />}
          saving={<SavingTab view={saving} today={today} />}
          debts={<DebtsTab view={debts} debtCategoryId={debtCategoryId} />}
        />
      </div>
    </div>
  );
}

function SpendingPanel({ summary, categories }: { summary: BudgetSummary; categories: CategoryRow[] }) {
  const { fmt, m } = useI18n();
  if (summary.categories.length === 0) {
    return (
      <div className="flex flex-col gap-3">
      <CategoriesHeading />
      <Card>
        <EmptyState
          icon="pie"
          title={m.budget.nothingAllocatedTitle}
          body={m.budget.nothingAllocatedBody}
        />
      </Card>
      </div>
    );
  }
  // Show figures in category-name order (categories arrive sorted by name).
  const order = new Map(categories.map((c, i) => [c.id, i]));
  const sorted = summary.categories
    .filter((f) => order.has(f.categoryId))
    .toSorted((a, b) => order.get(a.categoryId)! - order.get(b.categoryId)!);
  const byId = new Map(categories.map((c) => [c.id, c]));
  const colours = categorySeries(categories);

  return (
    <div className="flex flex-col gap-4">
      <CategoriesHeading />
      {groups.map(({ key, kind }) => {
        const figures = sorted.filter((f) => f.kind === kind);
        if (figures.length === 0) return null;
        const total = figures.reduce((sum, f) => sum + f.allocatedPence, 0);
        return (
          <section key={key} aria-labelledby={`group-${kind ?? "none"}`} className="flex flex-col gap-2">
            <h3
              id={`group-${kind ?? "none"}`}
              className="mx-1 flex justify-between text-micro font-semibold tracking-wide text-muted uppercase"
            >
              <span>{m.budget.groups[key]}</span>
              <span className="tabular-nums">{fmt.moneyTrim(total)}</span>
            </h3>
            <ul className="rounded-md bg-card">
              {figures.map((f, i) => {
                const c = byId.get(f.categoryId)!;
                return (
                  <li key={f.categoryId} className={`flex items-center gap-3 pr-1 ${i > 0 ? "border-t border-border" : ""}`}>
                    <AllocationRow figure={f} name={c.name} icon={categoryIcon(c)} series={colours.get(c.id)} />
                    <CategoryMenu categoryId={c.id} name={c.name} label={m.category.moreFor(c.name)} />
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
      <p className="mx-1 text-caption text-muted">{m.budget.listHint}</p>
    </div>
  );
}

/** "Categories" with "Add category" beside it (a text link, so it isn't mistaken for the + that adds an expense). */
function CategoriesHeading() {
  const { m } = useI18n();
  return (
    <div className="flex items-center justify-between">
      <h2 className="text-heading font-semibold text-text">{m.budget.categoriesHeading}</h2>
      <Link
        href="/budget/categories/new"
        className={`-mr-2.5 flex h-11 items-center rounded-pill px-2.5 text-row font-semibold text-accent-fg ${focusRing}`}
      >
        {m.budget.addCategory}
      </Link>
    </div>
  );
}
