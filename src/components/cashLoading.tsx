"use client";

import { Button, IconCircle, SkeletonForm } from "@/components/ds";
import { useI18n } from "@/i18n/client";
import { formFacts } from "@/lib/formFacts";
import { openedRow } from "@/lib/openedRow";
import { QuestionLoading } from "./budgetMoneyLoading";
import { AmountLoading, NoteLoading, RowLoading } from "./formLoading";
import { FromAddress, LoadingScreen, idAfter } from "./loadingParts";
import { WithdrawalForm } from "./WithdrawalForm";

/** Take out cash, a withdrawal, and a trip's leftover cash while they load (R111). The page draws the first two's headers. */

/** Trips with their own money, and what is in it. */
function tripMoney() {
  const facts = formFacts();
  return (facts?.trips ?? []).flatMap((t) =>
    t.fundId ? [{ fundId: t.fundId, name: t.name, startDate: t.startDate, endDate: t.endDate, balancePence: facts?.funds.find((f) => f.id === t.fundId)?.balancePence }] : [],
  );
}

/** The currency of the newest cash still in hand, as the form opens in. */
function latestCurrency(): string | undefined {
  const pots = Object.entries(formFacts()?.cashSources ?? {}).map(([currency, sources]) => ({ currency, date: sources.reduce((d, s) => (s.date > d ? s.date : d), "") }));
  return pots.sort((a, b) => (a.date < b.date ? 1 : -1))[0]?.currency;
}

export function NewWithdrawalLoading() {
  const { currency } = useI18n();
  return (
    <SkeletonForm>
      <FromAddress
        draw={(_, query) => {
          const facts = formFacts();
          if (!facts) return <WithdrawalShapes editing={false} />;
          const trip = facts.trips.find((t) => t.id === query.get("trip"));
          return (
            <WithdrawalForm
              id={null}
              used={false}
              fromBudgetOnly={!!trip && !trip.fundId}
              today={facts.today}
              tripMoney={tripMoney()}
              initial={{ date: facts.today, currency: latestCurrency() ?? currency, localAmount: null, homeAmount: null, note: "" }}
            />
          );
        }}
      />
    </SkeletonForm>
  );
}

export function EditWithdrawalLoading() {
  return (
    <SkeletonForm>
      <FromAddress
        draw={(path) => {
          const w = openedRow(path)?.withdrawal;
          if (!w) return <WithdrawalShapes editing />;
          return (
            <WithdrawalForm
              id={w.id}
              used={w.used}
              today={formFacts()?.today}
              tripMoney={tripMoney().map(({ balancePence: _, ...t }) => t)}
              initial={{ date: w.date, currency: w.currency, localAmount: w.localAmount, homeAmount: w.homeAmount, note: w.note ?? "", fundId: w.fundId }}
            />
          );
        }}
      />
    </SkeletonForm>
  );
}

function WithdrawalShapes({ editing }: { editing: boolean }) {
  const { m } = useI18n();
  const c = m.cash;
  return (
    <>
      <AmountLoading size="form" />
      <RowLoading icon="wallet" label={c.currency} />
      <RowLoading icon="calendar" label={c.date} />
      <NoteLoading />
      <div className="mt-auto flex gap-2.5 pt-4">
        <Button size="bottom" variant="primary" className="flex-1" disabled>
          {editing ? c.save : c.newTitle}
        </Button>
      </div>
    </>
  );
}

/** H4-8 Leftover cash: the question and its answers are always the same; the amount waits. */
export function TripCashLoading() {
  const { m, fmt } = useI18n();
  const e = m.tripEnd;
  return (
    <FromAddress
      draw={(path) => (
        <LoadingScreen kind="back" title={e.cashTitle} backHref={`/expenses/trips/${idAfter(path, "trips")}`}>
          <QuestionLoading
            icon={<IconCircle icon="banknote" tone="positive" />}
            label={e.cashStill}
            question={e.whatHappened}
            choices={[e.kept, e.exchanged(m.prefs.currencyName[fmt.currency]), e.spent]}
            confirm={e.confirm}
          />
        </LoadingScreen>
      )}
    />
  );
}
