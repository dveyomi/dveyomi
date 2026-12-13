"use client";

import { useI18n } from "@/i18n/client";
import { useId, useState } from "react";
import { ButtonLink, Card, EmptyState, SegmentedTabs } from "@/components/ui";
import { focusRing } from "@/components/ui/focus";
import { leftToPay, type IsoDate, type Period } from "@/lib/calc";
import type { RecurringItem, UpcomingView } from "@/lib/data/recurring";
import type { Kind } from "@/lib/validation/budgetEdit";
import Link from "next/link";
import { CategoryAvatar, CategoryLooksProvider, useCategoryLook } from "./CategoryLooks";
import { DueRow } from "./DueRow";
import { RecurringList } from "./RecurringList";

type Tab = "upcoming" | "all";
const RETURN = encodeURIComponent("/expenses/recurring");

/** A recurring payment already added this budget: name, "Paid Tue 1 Dec ✓", amount. */
function PaidRow({ name, categoryId, date, pence }: { name: string; categoryId: string; date: IsoDate; pence: number }) {
  const { fmt, m } = useI18n();
  const look = useCategoryLook(categoryId);
  return (
    <li className="flex min-h-11 items-center gap-3 py-2.5">
      {look ? <CategoryAvatar look={look} /> : null}
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-body font-medium text-text">{name}</span>
        <span className="truncate text-caption text-positive-fg">{m.recurring.upcoming.paidLine(fmt.shortDate(date))}</span>
      </div>
      <span className="shrink-0 text-body font-semibold tabular-nums text-muted">{fmt.money(pence)}</span>
    </li>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex flex-col rounded-lg bg-card px-4 pt-1.5 pb-1">
      <h2 id={id} className="flex min-h-11 items-center text-body font-semibold">
        {title}
      </h2>
      <ul className="flex flex-col [&>*+*]:border-t [&>*+*]:border-border">{children}</ul>
    </section>
  );
}

/**
 * Recurring payments (§5.8): Upcoming (this budget's left to pay and paid, then the next budget)
 * and All (every payment by how often, with what they cost a month and a year). With none yet,
 * suggestions to add the first.
 */
export function RecurringScreen({
  upcoming,
  rules,
  today,
  period,
  categories,
  initialTab = "upcoming",
}: {
  upcoming: UpcomingView;
  rules: RecurringItem[];
  today: IsoDate;
  period: Period;
  categories: { id: string; name: string; kind: Kind }[];
  initialTab?: Tab;
}) {
  const { fmt, m } = useI18n();
  const u = m.recurring.upcoming;
  const summaryId = useId();
  const [tab, setTab] = useState<Tab>(initialTab);

  if (rules.length === 0) {
    return (
      <Card>
        <EmptyState
          icon="repeat"
          title={u.firstTitle}
          body={u.firstBody}
          action={
            <div className="flex flex-col items-center gap-4">
              <ul className="flex flex-wrap justify-center gap-2">
                {u.suggestions.map((name) => (
                  <li key={name}>
                    <Link
                      href={`/expenses/new?repeat=monthly&name=${encodeURIComponent(name)}&returnTo=${RETURN}`}
                      className={`inline-flex min-h-11 items-center rounded-pill bg-card-raised px-4 text-label font-medium text-text ${focusRing}`}
                    >
                      {name}
                    </Link>
                  </li>
                ))}
              </ul>
              <ButtonLink href={`/expenses/new?repeat=monthly&returnTo=${RETURN}`} variant="primary" icon="plus">
                {u.addRecurring}
              </ButtonLink>
            </div>
          }
        />
      </Card>
    );
  }

  function change(next: Tab) {
    setTab(next);
    window.history.replaceState(null, "", next === "all" ? "/expenses/recurring?tab=all" : "/expenses/recurring");
  }

  const left = leftToPay(upcoming.due);
  const paidTotal = upcoming.paid.reduce((sum, p) => sum + p.pence, 0);

  return (
    <CategoryLooksProvider categories={categories}>
      <div className="flex flex-col gap-4">
        <SegmentedTabs
          label={u.view}
          options={[
            { value: "upcoming" as const, label: u.tabs.upcoming },
            { value: "all" as const, label: u.tabs.all },
          ]}
          value={tab}
          onChange={change}
        />
        {tab === "upcoming" ? (
          <>
            <section aria-labelledby={summaryId} className="flex flex-col rounded-lg bg-card px-4 py-3">
              <h2 id={summaryId} className="text-caption text-muted">
                {u.thisBudget(fmt.periodRange(upcoming.period.start, upcoming.period.end))}
              </h2>
              <dl className="mt-2 grid grid-cols-2">
                <div className="flex flex-col gap-0.5 pr-3">
                  <dt className="text-caption text-muted">{u.leftToPay}</dt>
                  <dd className="text-stat font-semibold tabular-nums text-text">{fmt.money(left.totalPence)}</dd>
                </div>
                <div className="flex flex-col gap-0.5 border-l border-border pl-3">
                  <dt className="text-caption text-muted">{u.paid}</dt>
                  <dd className="text-stat font-semibold tabular-nums text-text">{fmt.money(paidTotal)}</dd>
                </div>
              </dl>
            </section>
            {upcoming.due.length > 0 && left.lastDate ? (
              <Section title={u.leftToPayHeading(fmt.dayMonth(left.lastDate))}>
                {upcoming.due.map((item) => (
                  <DueRow key={`${item.ruleId}|${item.date}`} item={item} />
                ))}
              </Section>
            ) : null}
            {upcoming.next.length > 0 ? (
              <Section title={u.nextBudget(fmt.dayMonth(upcoming.nextPeriod.start))}>
                {upcoming.next.map((item) => (
                  <DueRow key={`${item.ruleId}|${item.date}`} item={item} />
                ))}
              </Section>
            ) : null}
            {upcoming.paid.length > 0 ? (
              <Section title={u.paid}>
                {upcoming.paid.map((p) => (
                  <PaidRow key={`${p.ruleId}|${p.date}`} {...p} />
                ))}
              </Section>
            ) : null}
          </>
        ) : (
          <RecurringList rules={rules} period={period} today={today} />
        )}
      </div>
    </CategoryLooksProvider>
  );
}
