"use client";

import { useI18n } from "@/i18n/client";
import { AllocationCard } from "@/components/AllocationCard";
import { BudgetTabs, type BudgetTab } from "@/components/BudgetTabs";
import { CategoryMenu } from "@/components/CategoryMenu";
import { categoryIcon, categorySeries } from "@/components/categoryIcon";
import { SavedNotice, type SavedNoticeKind } from "@/components/SavedNotice";
import { SavingTab } from "@/components/SavingTab";
import { UnassignedNudge } from "@/components/UnassignedNudge";
import { BudgetSummaryCard } from "@/components/BudgetSummaryCard";
import { ButtonLink, Card, EmptyState, Notice } from "@/components/ui";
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
  /** The Saving tab's funds and waiting savings. */
  saving: SavingView;
  /** The user's today, for dating money added to a fund. */
  today: IsoDate;
  /** A confirmation after returning from the editor, the ⋯ menu or the review. */
  notice?: SavedNoticeKind;
  /** An ended period waiting for review, leftovers carried in, and the unassigned nudge. */
  review?: ReviewStatus;
};

const groups = [
  { key: "need", kind: "need" },
  { key: "want", kind: "want" },
  { key: "none", kind: null },
] as const;

/** The Budget tab (§5.4). Every figure is read from `summary`; nothing is worked out here. */
export function BudgetOverview({ period, summary, categories, tab, saving, today, notice, review }: BudgetOverviewProps) {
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
    <div className="grid items-start gap-6 lg:grid-cols-5">
      <section aria-label={b.thisPeriod} className="flex flex-col gap-4 lg:sticky lg:top-8 lg:col-span-2">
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
        <BudgetSummaryCard summary={summary} period={period}>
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
        />
      </div>
    </div>
  );
}

function SpendingPanel({ summary, categories }: { summary: BudgetSummary; categories: CategoryRow[] }) {
  const { m } = useI18n();
  if (summary.categories.length === 0) {
    return (
      <div className="flex flex-col gap-3">
      <AddCategory />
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
    <div className="flex flex-col gap-6">
      <AddCategory />
      {groups.map(({ key, kind }) => {
        const figures = sorted.filter((f) => f.kind === kind);
        if (figures.length === 0) return null;
        return (
          <section key={key} aria-labelledby={`group-${kind ?? "none"}`} className="flex flex-col gap-3">
            <h2 id={`group-${kind ?? "none"}`} className="text-caption font-semibold tracking-wide text-muted uppercase">
              {m.budget.groups[key]}
            </h2>
            <ul className="grid gap-3 xl:grid-cols-2">
              {figures.map((f) => {
                const c = byId.get(f.categoryId)!;
                return (
                  <li key={f.categoryId} className="relative">
                    <AllocationCard figure={f} name={c.name} icon={categoryIcon(c)} series={colours.get(c.id)} />
                    <div className="absolute top-3 right-2">
                      <CategoryMenu categoryId={c.id} name={c.name} label={m.category.moreFor(c.name)} />
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

/** "Add category", by the category list (a text button, so it isn't mistaken for the + that adds an expense). */
function AddCategory() {
  const { m } = useI18n();
  return (
    <div className="flex justify-end">
      <ButtonLink href="/budget/categories/new" variant="ghost" icon="plus">
        {m.budget.addCategory}
      </ButtonLink>
    </div>
  );
}
