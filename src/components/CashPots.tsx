"use client";

import { useI18n } from "@/i18n/client";
import { useId, useState } from "react";
import { KeptExpenseToast } from "./KeptExpenseToast";
import type { IsoDate } from "@/lib/calc";
import { keepOpened } from "@/lib/openedRow";
import { Button, Card, EmptyState, IconCircle, ListCard, ListRow } from "@/components/ds";
import { rateText } from "@/lib/calc";
import { formatLocal } from "@/lib/cashCurrency";
import type { CashPot } from "@/lib/data/cash";
import { CURRENCIES } from "@/lib/locale";
import type { Kind } from "@/lib/validation/budgetEdit";
import { LeftoverCashSheet } from "./LeftoverCashSheet";
import { editHref } from "./TransactionList";

type CashPotsProps = {
  /** Newest first, as loadCashView gives them. */
  pots: CashPot[];
  /** For the leftover sheet's category choice. */
  categories: { id: string; name: string; kind: Kind }[];
  /** Today, for the Deleted toast's date line (B1d); without it no toast is shown here. */
  today?: IsoDate;
};

/**
 * The Cash screen's body (no board draws it; built from ds pieces, Task 14): one card per currency,
 * its withdrawals with their rates, and what was spent from it.
 */
export function CashPots({ pots, categories, today }: CashPotsProps) {
  const { m } = useI18n();
  // A cash spend deleted from its screen comes back here with its Undo (B1d).
  const kept = today ? <KeptExpenseToast today={today} /> : null;
  const c = m.cash;
  if (pots.length === 0)
    return (
      <>
        {kept}
        <Card>
          <EmptyState icon="wallet" title={c.emptyTitle} body={c.emptyBody} action={{ label: c.takeOut, href: "/expenses/cash/new" }} />
        </Card>
      </>
    );
  return (
    <div className="flex flex-col gap-4">
      {kept}
      {pots.map((pot) => (
        <PotCard key={pot.currency} pot={pot} categories={categories} />
      ))}
      <Card layout="flex flex-col gap-2">
        <h2 className="text-row font-semibold">{c.howTitle}</h2>
        <p className="text-label text-muted">{c.howKeep}</p>
        <p className="text-label text-muted">{c.howSpend}</p>
      </Card>
    </div>
  );
}

function PotCard({ pot, categories }: { pot: CashPot; categories: CashPotsProps["categories"] }) {
  const { m, fmt, locale, currency: home } = useI18n();
  const c = m.cash;
  const headingId = useId();
  const [settling, setSettling] = useState(false);
  const local = (n: number) => formatLocal(n, pot.currency, locale);
  const rate = (l: number, h: number) => c.rate(`${CURRENCIES[home].symbol}1`, rateText(l, h), pot.currency);

  return (
    <ListCard labelledBy={headingId}>
      <div className="flex flex-col gap-0.5 pt-4 pb-2">
        <h2 id={headingId} className="text-heading font-semibold">
          {c.potTitle(pot.currency)}
        </h2>
        <p className="text-label text-muted">{c.potSummary(local(pot.leftLocal), fmt.money(pot.leftHome))}</p>
      </div>
      <h3 className="pt-2 text-caption font-semibold text-muted">{c.withdrawals}</h3>
      <ul>
        {pot.withdrawals.map((w) => (
          <li key={w.id}>
            <ListRow
              href={`/expenses/cash/${w.id}`}
              onClick={() => keepOpened(`/expenses/cash/${w.id}`, { name: "", withdrawal: w })}
              icon={<IconCircle icon="banknote" tone="neutral" />}
              title={c.withdrawalLine(local(w.localAmount), fmt.money(w.homeAmount))}
              detail={[fmt.dayMonth(w.date), pot.currency === home ? null : rate(w.localAmount, w.homeAmount), c.leftOf(local(w.leftLocal))].filter(Boolean).join(" · ")}
              wrapDetail
            />
          </li>
        ))}
      </ul>
      <h3 className="pt-2 text-caption font-semibold text-muted">{c.spends}</h3>
      {pot.spends.length === 0 ? (
        <p className="py-3 text-label text-muted">{c.noSpends}</p>
      ) : (
        <ul>
          {pot.spends.map((s) => (
            <li key={s.id}>
              <ListRow href={editHref(s.id, "/expenses/cash")} onClick={() => keepOpened(editHref(s.id, ""), { name: s.name, cash: { currency: pot.currency, amount: s.local } })} icon={<IconCircle icon="receipt" tone="neutral" />} title={s.name} detail={fmt.dayMonth(s.date)} amount={`${local(s.local)} · ${fmt.money(s.home)}`} />
            </li>
          ))}
        </ul>
      )}
      {pot.leftLocal > 0 ? (
        <div className="pt-2 pb-3">
          <Button size="card" variant="tonal" onClick={() => setSettling(true)}>
            {c.leftover}
          </Button>
          <LeftoverCashSheet pot={pot} categories={categories} open={settling} onClose={() => setSettling(false)} />
        </div>
      ) : null}
    </ListCard>
  );
}
