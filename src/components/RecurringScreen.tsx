"use client";

import { useState } from "react";
import { useI18n } from "@/i18n/client";
import { CategoryPill, Chip, DayHeader, EmptyState, IconButton, IconCircle, ListCard, ListRow, ScreenHeader, SegmentedControl, SummaryCard } from "@/components/ds";
import { leftToPay, type DueItem, type IsoDate } from "@/lib/calc";
import type { RecurringItem, UpcomingView } from "@/lib/data/recurring";
import type { Kind } from "@/lib/validation/budgetEdit";
import { CategoryLooksProvider, useCategoryLook } from "./CategoryLooks";
import { keepOpened } from "@/lib/openedRow";
import { groupRules, groupTotal, instalments, monthlyAndYearly, scheduleLine } from "./recurringLines";

type Tab = "upcoming" | "all";
type CategoryInfo = { id: string; name: string; kind: Kind; icon?: string | null; colour?: string | null };

const paymentHref = (id: string) => `/expenses/recurring/${encodeURIComponent(id)}`;

/** Tapping a payment's row hands over what is already known about it (R111). */
function useOpenPayment() {
  const { fmt } = useI18n();
  return (rule: RecurringItem | undefined) => {
    if (!rule?.nextDue) return;
    keepOpened(paymentHref(rule.id), { name: rule.name, pence: rule.nextPence, frequency: rule.frequency, dateLabel: fmt.shortDate(rule.nextDue) });
  };
}

/** A payment's category circle (40), or the brand repeat circle while categories load. */
export function PaymentIcon({ categoryId }: { categoryId: string }) {
  const look = useCategoryLook(categoryId);
  return look ? <IconCircle icon={look.icon} tone={look.series} /> : <IconCircle icon="repeat" tone="brand" />;
}

/** "Pays off a debt: £80 left" under a payment that pays one off (E1). */
function DebtTag({ rule, short = false }: { rule: RecurringItem | undefined; short?: boolean }) {
  const { fmt, m } = useI18n();
  if (!rule?.debt) return null;
  return (
    <Chip size="read" tone="brand">
      {short ? m.recurring.form.paysOffDebt : m.debts.paysOff(fmt.moneyTrim(rule.debt.leftPence))}
    </Chip>
  );
}

function DueRows({ items, rules }: { items: DueItem[]; rules: Map<string, RecurringItem> }) {
  const { fmt, m } = useI18n();
  const u = m.recurring.upcoming;
  const open = useOpenPayment();
  return items.map((item) => {
    const rule = rules.get(item.ruleId);
    const left = rule ? instalments(rule, item.date, m) : null;
    return (
      <ListRow
        key={`${item.ruleId}|${item.date}`}
        icon={<PaymentIcon categoryId={item.categoryId} />}
        title={item.name}
        detail={left ? `${u.dueShort(fmt.shortDate(item.date))} · ${left}` : u.dueLine(fmt.shortDate(item.date), u.every[item.frequency])}
        tag={rule?.debt ? <DebtTag rule={rule} /> : undefined}
        amount={fmt.money(item.pence)}
        href={paymentHref(item.ruleId)}
        onClick={() => open(rule)}
        chevron
      />
    );
  });
}

/** E1 Upcoming: this budget's left to pay and paid, what's left by its end, the next budget, then what's paid. */
function Upcoming({ upcoming, rules }: { upcoming: UpcomingView; rules: RecurringItem[] }) {
  const { fmt, m } = useI18n();
  const u = m.recurring.upcoming;
  const open = useOpenPayment();
  const byId = new Map(rules.map((r) => [r.id, r]));
  const left = leftToPay(upcoming.due).totalPence;
  const paid = upcoming.paid.reduce((sum, p) => sum + p.pence, 0);
  const nextTotal = upcoming.next.reduce((sum, p) => sum + p.pence, 0);
  return (
    <>
      <SummaryCard
        label={u.thisBudget(fmt.periodRange(upcoming.period.start, upcoming.period.end))}
        figures={[
          { label: u.leftToPay, pence: left },
          { label: u.paid, pence: paid },
        ]}
      />
      {upcoming.due.length > 0 || upcoming.next.length > 0 ? (
        <ListCard>
          {upcoming.due.length > 0 ? (
            <>
              <DayHeader title={u.leftToPayHeading(fmt.dayMonth(upcoming.period.end))} totalPence={left} />
              <div>
                <DueRows items={upcoming.due} rules={byId} />
              </div>
            </>
          ) : null}
          {upcoming.next.length > 0 ? (
            <>
              <DayHeader title={u.nextBudget(fmt.dayMonth(upcoming.nextPeriod.start))} totalPence={nextTotal} />
              <div>
                <DueRows items={upcoming.next} rules={byId} />
              </div>
            </>
          ) : null}
        </ListCard>
      ) : null}
      {upcoming.paid.length > 0 ? (
        <ListCard>
          <DayHeader title={u.paid} totalPence={paid} />
          <div>
            {upcoming.paid.map((p) => (
              <ListRow
                key={`${p.ruleId}|${p.date}`}
                icon={<PaymentIcon categoryId={p.categoryId} />}
                title={p.name}
                detail={u.paidLine(fmt.shortDate(p.date))}
                amount={fmt.money(p.pence)}
                href={paymentHref(p.ruleId)}
                onClick={() => open(byId.get(p.ruleId))}
                chevron
              />
            ))}
          </div>
        </ListCard>
      ) : null}
    </>
  );
}

/** E2 All: every payment by how often, each group with its total, Paused last and faded; then a month and a year. */
function All({ rules, today }: { rules: RecurringItem[]; today: IsoDate }) {
  const { fmt, m } = useI18n();
  const u = m.recurring.upcoming;
  const open = useOpenPayment();
  const { monthPence, yearPence } = monthlyAndYearly(rules);
  return (
    <>
      <ListCard>
        {groupRules(rules, today).map((g) => (
          <div key={g.key}>
            <DayHeader title={u.groups[g.key]} totalPence={groupTotal(g.key, g.rules)} />
            <div>
              {g.rules.map((r) => (
                <ListRow
                  key={r.id}
                  icon={<PaymentIcon categoryId={r.categoryId} />}
                  title={r.name}
                  detail={scheduleLine(r, g.key, m, fmt, today)}
                  tag={r.debt ? <DebtTag rule={r} short /> : undefined}
                  amount={fmt.money(r.nextPence)}
                  href={paymentHref(r.id)}
                  onClick={() => open(r)}
                  paused={g.key === "paused"}
                  chevron
                />
              ))}
            </div>
          </div>
        ))}
      </ListCard>
      <p className="text-center text-caption text-muted">{u.totals(fmt.money(monthPence), yearPence > 0 ? fmt.moneyTrim(yearPence) : null)}</p>
    </>
  );
}

/**
 * Recurring payments (E1, E2, E5): Back, the title and a brand + that adds one; Upcoming and All. With none
 * yet (E5), an invitation with suggestions, each opening the new-payment form with its name.
 */
export function RecurringScreen({
  upcoming,
  rules,
  today,
  categories,
  initialTab = "upcoming",
}: {
  upcoming: UpcomingView;
  rules: RecurringItem[];
  today: IsoDate;
  categories: CategoryInfo[];
  initialTab?: Tab;
}) {
  const { m } = useI18n();
  const u = m.recurring.upcoming;
  const [tab, setTab] = useState<Tab>(initialTab);

  if (rules.length === 0) {
    return (
      <div className="flex flex-col gap-4">
        <ScreenHeader kind="back" backHref="/expenses" title={m.recurring.title} />
        <EmptyState size="screen" icon="repeat" title={u.firstTitle} body={u.firstBody} action={{ label: u.addRecurring, href: "/expenses/recurring/new" }}>
          <ul className="flex flex-wrap justify-center gap-2">
            {u.suggestions.map((name) => (
              <li key={name}>
                <CategoryPill name={name} icon="plus" colour="brand" href={`/expenses/recurring/new?name=${encodeURIComponent(name)}`} />
              </li>
            ))}
          </ul>
        </EmptyState>
      </div>
    );
  }

  function change(next: Tab) {
    setTab(next);
    window.history.replaceState(null, "", next === "all" ? "/expenses/recurring?tab=all" : "/expenses/recurring");
  }

  return (
    <CategoryLooksProvider categories={categories}>
      <div className="flex flex-col gap-4">
        <ScreenHeader
          kind="back"
          backHref="/expenses"
          title={m.recurring.title}
          action={<IconButton icon="plus" tone="brand" label={m.recurring.addLabel} href="/expenses/recurring/new" />}
        />
        <SegmentedControl
          size="screen"
          label={u.view}
          options={[
            { value: "upcoming" as const, label: u.tabs.upcoming },
            { value: "all" as const, label: u.tabs.all },
          ]}
          value={tab}
          onChange={change}
        />
        {tab === "upcoming" ? <Upcoming upcoming={upcoming} rules={rules} /> : <All rules={rules} today={today} />}
      </div>
    </CategoryLooksProvider>
  );
}
