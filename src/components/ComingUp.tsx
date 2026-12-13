"use client";

import { useI18n } from "@/i18n/client";
import { useId } from "react";
import Link from "next/link";
import { ButtonLink, EmptyState, Icon } from "@/components/ui";
import { focusRing } from "@/components/ui/focus";
import { leftToPay, type DueItem } from "@/lib/calc";
import { DueRow } from "./DueRow";

/** How many payments Coming up lists; the rest are a tap away. */
const SHOWN = 5;
export const ADD_RECURRING_HREF = `/expenses/new?repeat=monthly&returnTo=${encodeURIComponent("/expenses")}`;

/** Under the calendar: the recurring payments still to pay this budget, or a way to add the first one. */
export function ComingUp({ items, hasRules }: { items: DueItem[]; hasRules: boolean }) {
  const { fmt, m } = useI18n();
  const u = m.recurring.upcoming;
  const headingId = useId();
  const left = leftToPay(items);
  return (
    <section aria-labelledby={headingId} className="flex flex-col rounded-lg bg-card px-4 pt-1.5 pb-2">
      <div className="flex min-h-11 items-center justify-between gap-3">
        <h2 id={headingId} className="text-body font-semibold">
          {u.comingUp}
        </h2>
        {items.length > 0 ? <span className="text-body font-semibold tabular-nums">{fmt.money(left.totalPence)}</span> : null}
      </div>
      {!hasRules ? (
        <EmptyState
          icon="repeat"
          title={u.nothingComing}
          body={u.nothingComingBody}
          action={
            <ButtonLink href={ADD_RECURRING_HREF} variant="primary" icon="plus">
              {u.addRecurring}
            </ButtonLink>
          }
        />
      ) : (
        <>
          {items.length > 0 ? (
            <ul className="flex flex-col [&>*+*]:border-t [&>*+*]:border-border">
              {items.slice(0, SHOWN).map((item) => (
                <DueRow key={`${item.ruleId}|${item.date}`} item={item} />
              ))}
            </ul>
          ) : null}
          <Link
            href="/expenses/recurring"
            className={`flex min-h-12 items-center justify-between gap-3 border-t border-border text-label ${focusRing}`}
          >
            <span className="flex flex-col">
              <span className="font-semibold text-text">{u.allRecurring}</span>
              {items.length > 0 ? <span className="text-caption text-muted">{u.leftCount(left.count, fmt.money(left.totalPence))}</span> : null}
            </span>
            <Icon name="chevron-right" size="sm" />
          </Link>
        </>
      )}
    </section>
  );
}
