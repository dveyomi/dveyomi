"use client";

import { useI18n } from "@/i18n/client";
import { useId } from "react";
import { Button, EmptyState, ListCard, ListRow } from "@/components/ds";
import { leftToPay, type DueItem } from "@/lib/calc";
import { keepOpened } from "@/lib/openedRow";
import { PaymentIcon } from "./RecurringScreen";

/** How many payments Coming up lists; the rest are a tap away. */
const SHOWN = 5;

/**
 * Coming up on Expenses (B1, E3): the recurring payments still to pay this budget, what that comes to and
 * See all; with none set up, it stays as an invitation that opens Recurring payments (E3).
 */
export function ComingUp({ items, hasRules }: { items: DueItem[]; hasRules: boolean }) {
  const { fmt, m } = useI18n();
  const u = m.recurring.upcoming;
  const headingId = useId();
  const left = leftToPay(items);
  // The payment's screen shows its next one, which a later row of the same payment isn't.
  function open(ruleId: string) {
    const next = items.find((x) => x.ruleId === ruleId);
    if (next) keepOpened(`/expenses/recurring/${encodeURIComponent(ruleId)}`, { name: next.name, pence: next.pence, frequency: next.frequency, dateLabel: fmt.shortDate(next.date) });
  }
  return (
    <ListCard labelledBy={headingId}>
      <div className="flex min-h-icon-button items-center justify-between gap-3 pt-2">
        <div className="flex min-w-0 flex-col">
          <h2 id={headingId} className="text-heading font-semibold">
            {u.comingUp}
          </h2>
          {hasRules && items.length > 0 ? <p className="text-caption text-muted">{u.leftToPayLine(fmt.money(left.totalPence))}</p> : null}
        </div>
        {hasRules ? (
          <Button size="card" variant="text" href="/expenses/recurring">
            {m.ds.seeAll}
          </Button>
        ) : null}
      </div>
      {!hasRules ? (
        <EmptyState icon="repeat" title={u.nothingComing} body={u.nothingComingBody} action={{ label: u.addRecurring, href: "/expenses/recurring" }} />
      ) : items.length > 0 ? (
        <div>
          {items.slice(0, SHOWN).map((item) => (
            <ListRow
              key={`${item.ruleId}|${item.date}`}
              icon={<PaymentIcon categoryId={item.categoryId} />}
              title={item.name}
              detail={u.dueShort(fmt.shortDate(item.date))}
              amount={fmt.money(item.pence)}
              amountTone="due"
              href={`/expenses/recurring/${encodeURIComponent(item.ruleId)}`}
              onClick={() => open(item.ruleId)}
            />
          ))}
        </div>
      ) : null}
    </ListCard>
  );
}
