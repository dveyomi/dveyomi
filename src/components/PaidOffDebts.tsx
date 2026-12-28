"use client";

import { useId } from "react";
import { EmptyState, ListCard, ScreenHeader } from "@/components/ds";
import { useI18n } from "@/i18n/client";
import type { IsoDate } from "@/lib/calc";
import type { DebtView } from "@/lib/data/debts";
import { categorySeries } from "./categoryIcon";
import { DebtRow } from "./DebtsTab";

/** Paid off (from G1's row; no board of its own): G1's rows for the debts with nothing left. */
export function PaidOffDebts({ debts, all, today }: { debts: DebtView[]; all: DebtView[]; today: IsoDate }) {
  const { m } = useI18n();
  const listId = useId();
  const colours = categorySeries(all.map((x) => ({ id: x.id, name: x.name, colour: x.colour })));
  return (
    <div className="flex flex-col gap-4 pb-6">
      <ScreenHeader kind="back" backHref="/budget?tab=debts" title={m.debts.paidOff} />
      <ListCard labelledBy={listId}>
        <h2 id={listId} className="sr-only">
          {m.debts.paidOff}
        </h2>
        {debts.length === 0 ? (
          <EmptyState icon="check" title={m.debts.paidOff} body={m.debts.emptyBody} />
        ) : (
          debts.map((x) => <DebtRow key={x.id} debt={x} today={today} colour={colours.get(x.id) ?? 1} />)
        )}
      </ListCard>
    </div>
  );
}
