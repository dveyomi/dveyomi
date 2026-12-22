"use client";

import { useI18n } from "@/i18n/client";
import { useId, useState } from "react";
import { KeptExpenseToast } from "./KeptExpenseToast";
import type { IsoDate } from "@/lib/calc";
import { Button, ButtonLink, Card, EmptyState, ListRow } from "@/components/ui";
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

/** The Cash screen's body: one card per currency, its withdrawals with their rates, and what was spent from it. */
export function CashPots({ pots, categories, today }: CashPotsProps) {
  const { m } = useI18n();
  // A cash spend deleted from its screen comes back here with its Undo (B1d).
  const kept = today ? <KeptExpenseToast today={today} /> : null;
  const c = m.cash;
  if (pots.length === 0)
    return (
      <Card>
        {kept}
        <EmptyState
          icon="wallet"
          title={c.emptyTitle}
          body={c.emptyBody}
          action={
            <ButtonLink href="/expenses/cash/new" variant="primary" icon="plus">
              {c.takeOut}
            </ButtonLink>
          }
        />
      </Card>
    );
  return (
    <div className="flex flex-col gap-4">
      {kept}
      {pots.map((pot) => (
        <PotCard key={pot.currency} pot={pot} categories={categories} />
      ))}
      <Card>
        <h2 className="text-body font-semibold text-text">{c.howTitle}</h2>
        <p className="mt-2 text-body text-muted">{c.howKeep}</p>
        <p className="mt-2 text-body text-muted">{c.howSpend}</p>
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
    <section aria-labelledby={headingId} className="flex flex-col gap-4 rounded-md bg-card p-4">
      <div>
        <h2 id={headingId} className="text-title font-semibold text-text">
          {c.potTitle(pot.currency)}
        </h2>
        <p className="text-body text-muted">{c.potSummary(local(pot.leftLocal), fmt.money(pot.leftHome))}</p>
      </div>
      <div>
        <h3 className="text-caption font-semibold uppercase text-muted">{c.withdrawals}</h3>
        <ul>
          {pot.withdrawals.map((w) => (
            <li key={w.id}>
              <ListRow
                href={`/expenses/cash/${w.id}`}
                title={c.withdrawalLine(local(w.localAmount), fmt.money(w.homeAmount))}
                subtitle={[fmt.dayMonth(w.date), pot.currency === home ? null : rate(w.localAmount, w.homeAmount), c.leftOf(local(w.leftLocal))]
                  .filter(Boolean)
                  .join(" · ")}
              />
            </li>
          ))}
        </ul>
      </div>
      <div>
        <h3 className="text-caption font-semibold uppercase text-muted">{c.spends}</h3>
        {pot.spends.length === 0 ? (
          <p className="py-2 text-body text-muted">{c.noSpends}</p>
        ) : (
          <ul>
            {pot.spends.map((s) => (
              <li key={s.id}>
                <ListRow href={editHref(s.id, "/expenses/cash")} title={s.name} subtitle={fmt.dayMonth(s.date)} trailing={`${local(s.local)} · ${fmt.money(s.home)}`} />
              </li>
            ))}
          </ul>
        )}
      </div>
      {pot.leftLocal > 0 ? (
        <div>
          <Button variant="secondary" onClick={() => setSettling(true)}>
            {c.leftover}
          </Button>
          <LeftoverCashSheet pot={pot} categories={categories} open={settling} onClose={() => setSettling(false)} />
        </div>
      ) : null}
    </section>
  );
}
