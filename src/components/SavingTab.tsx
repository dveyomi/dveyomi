"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { deleteFundAction, keepFundAction } from "@/app/(app)/budget/fundActions";
import { AskCard, BottomSheet, Button, Card, EmptyState, FlagCircle, FormError, IconCircle, ListCard, ListRow, Money, PopoverMenu, focusRing, hitArea, type Series } from "@/components/ds";
import { useI18n } from "@/i18n/client";
import type { Format } from "@/i18n/format";
import type { Messages } from "@/i18n/messages";
import { daysBetween, flagFor, type IsoDate, type YearMonth } from "@/lib/calc";
import type { FundView, SavingView, WaitingPrompt } from "@/lib/data/funds";
import { categorySeries, fundIcon } from "./categoryIcon";
import { FundMoneySheet, FundMoveSheet } from "./FundMoneySheet";
import { takeSavingToast, useFundToast, type FundToast } from "./fundToast";

/** The trip being spent and the trips being saved for, for the Trips card (F1). */
export type SavingTrips = {
  now: {
    id: string;
    name: string;
    flag: string | null;
    fundId: string | null;
    /** The trip's spending money left, or null without a budget. */
    leftPence: number | null;
    spentPence: number;
    perDayPence: number | null;
    dayIndex: number;
    days: number;
  } | null;
  coming: { id: string; name: string; flag: string | null; fundId: string | null; savedPence: number; budgetPence: number | null; startDate: IsoDate }[];
};

type SavingTabProps = {
  view: SavingView;
  today: IsoDate;
  /** This budget's Left to spend, for FA1 and FA2's before → after line. */
  leftToSpendPence: number | null;
  trips: SavingTrips;
  /** T1f: the saving fund named like a place to ask about, picked with the page so nothing moves. */
  tripPromptFund: { id: string; name: string } | null;
};

type Sheet = "contribution" | "withdrawal" | "transfer" | "delete";
type Open = { sheet: Sheet; fund: FundView } | null;

const share = (part: number, whole: number) => (whole > 0 ? Math.max(0, Math.min(100, (part / whole) * 100)) : 0);

/**
 * The Budget tab's Saving view (F1): what's saved in funds and trips, with this budget's savings and the
 * ones waiting to be moved (Move → F6); "Is Taiwan a trip?" (T1f) when a fund is named like a place; the
 * Funds card, each fund in its own icon and colour with a 6 bar and its ⋯ menu (F2); and the Trips card.
 * With no funds, F7. Money moved from here, or from F6, says so in the one toast, with Undo (R131).
 */
export function SavingTab({ view, today, leftToSpendPence, trips, tripPromptFund }: SavingTabProps) {
  const { m, fmt } = useI18n();
  const sv = m.saving;
  const router = useRouter();
  const summaryId = useId();
  const fundsId = useId();
  const tripsId = useId();
  const [open, setOpen] = useState<Open>(null);
  const [kept, setKept] = useState(false);
  const toast = useFundToast();
  const { show } = toast;

  // F6's Move lands here with its toast, kept for this one visit.
  useEffect(() => {
    const t = takeSavingToast();
    // Reading the kept toast once: it belongs to this visit.
    if (t) show(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const saving = view.funds.filter((f) => f.kind === "saving");
  const colours = categorySeries(saving.map((f) => ({ id: f.id, name: f.name, colour: f.colour })));
  const spendingFund = trips.now?.fundId ?? null;
  const total = view.funds.filter((f) => f.id !== spendingFund).reduce((sum, f) => sum + f.balancePence, 0);
  const thisBudget = view.thisBudgetPence ?? 0;
  const now = trips.now;
  const line = [
    thisBudget > 0 ? sv.thisBudget(fmt.money(thisBudget)) : null,
    now && now.leftPence !== null && now.leftPence > 0 ? sv.beingSpentOnTrip(fmt.money(now.leftPence), now.name) : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const noFunds = saving.length === 0;

  function done(t: FundToast) {
    setOpen(null);
    show(t);
    router.refresh();
  }

  return (
    <>
      <Card labelledBy={summaryId}>
        <div className="flex flex-col gap-2.5">
          <h2 id={summaryId} className="text-caption text-muted">
            {noFunds ? sv.savingThisBudget : sv.savedInFundsAndTrips}
          </h2>
          <span className="-mt-1.5">
            <Money pence={noFunds ? thisBudget : total} size="card" remember="saving" />
          </span>
          {noFunds ? <p className="text-caption text-muted">{sv.addFundToDecide}</p> : line ? <p className="text-caption text-muted">{line}</p> : null}
          {noFunds ? null : view.waiting.map((p) => <WaitingRow key={p.periodId} prompt={p} today={today} />)}
        </div>
      </Card>

      {toast.problem ? <FormError>{toast.problem}</FormError> : null}

      {tripPromptFund && !kept ? (
        <AskCard
          icon={<IconCircle icon="plane" tone="brand" />}
          question={m.trips.fundIsTrip(tripPromptFund.name)}
          detail={m.trips.fundIsTripBody}
          yes={{ label: m.trips.makeItTrip, onClick: () => router.push(`/budget/funds/${tripPromptFund.id}/trip`) }}
          no={{
            label: m.trips.keepAsFund,
            onClick: () => {
              setKept(true);
              void keepFundAction(tripPromptFund.id);
            },
          }}
        />
      ) : null}

      <ListCard labelledBy={fundsId}>
        <div className="flex min-h-12 items-center justify-between">
          <h2 id={fundsId} className="text-heading font-semibold">
            {sv.funds}
          </h2>
          <Link href="/budget/funds/new" className={`-mr-2 flex min-h-icon-button items-center rounded-pill px-2 text-row font-semibold text-accent-fg ${focusRing}`}>
            {sv.addFund}
          </Link>
        </div>
        {noFunds ? (
          <EmptyState icon="savings" title={sv.noFundsTitle} body={sv.noFundsBody} action={{ label: sv.addFund, href: "/budget/funds/new" }} />
        ) : (
          <div>
            {saving.map((f) => (
              <FundRow
                key={f.id}
                fund={f}
                colour={colours.get(f.id) ?? 1}
                canMove={view.funds.length > 1}
                onOpen={(sheet) => setOpen({ sheet, fund: f })}
              />
            ))}
          </div>
        )}
      </ListCard>

      {now || trips.coming.length > 0 ? (
        <ListCard labelledBy={tripsId}>
          <div className="flex min-h-12 items-center justify-between">
            <h2 id={tripsId} className="text-heading font-semibold">
              {sv.tripsGroup}
            </h2>
            <Link href="/expenses/trips" className={`-mr-2 flex min-h-icon-button items-center rounded-pill px-2 text-row font-semibold text-accent-fg ${focusRing}`}>
              {sv.allTrips}
            </Link>
          </div>
          <div>
            {now ? (
              <ListRow
                href={`/expenses/trips/${now.id}`}
                icon={<FlagCircle flag={now.flag ?? flagFor(now.name)} />}
                title={now.name}
                strong
                amount={now.leftPence !== null ? sv.tripLeft(fmt.money(now.leftPence)) : sv.tripSpent(fmt.money(now.spentPence))}
                bar={{ valuePercent: now.leftPence !== null ? share(now.leftPence, now.leftPence + now.spentPence) : 100, size: "row", remember: `trip-row:${now.id}` }}
                detail={sv.spendingNow(now.dayIndex, now.days)}
                detailEnd={now.perDayPence !== null ? sv.aDay(fmt.moneyWhole(Math.floor(now.perDayPence / 100) * 100)) : undefined}
                chevron
              />
            ) : null}
            {trips.coming.map((t) => (
              <ListRow
                key={t.id}
                href={`/expenses/trips/${t.id}`}
                icon={<FlagCircle flag={t.flag ?? flagFor(t.name)} />}
                title={t.name}
                strong
                amount={fmt.money(t.savedPence)}
                bar={{ valuePercent: t.budgetPence !== null ? share(t.savedPence, t.budgetPence) : 0, size: "row", remember: `trip-row:${t.id}` }}
                detail={t.budgetPence !== null ? sv.savingFor(fmt.moneyWhole(t.savedPence), fmt.moneyWhole(t.budgetPence)) : sv.savingNoBudget}
                detailEnd={sv.inDays(daysBetween(today, t.startDate))}
                chevron
              />
            ))}
          </div>
        </ListCard>
      ) : null}

      {open && (open.sheet === "contribution" || open.sheet === "withdrawal") ? (
        <FundMoneySheet fund={open.fund} kind={open.sheet} today={today} leftToSpendPence={leftToSpendPence} onClose={() => setOpen(null)} onDone={done} />
      ) : null}
      {open?.sheet === "transfer" ? (
        <FundMoveSheet fund={open.fund} others={view.funds.filter((o) => o.id !== open.fund.id)} today={today} onClose={() => setOpen(null)} onDone={done} />
      ) : null}
      {open?.sheet === "delete" ? <DeleteFundSheet fund={open.fund} onClose={() => setOpen(null)} /> : null}
      {toast.element}
    </>
  );
}

/** "£400.00 waiting to be moved · This budget's savings · Move", inside the summary card, under a divider. */
function WaitingRow({ prompt, today }: { prompt: WaitingPrompt; today: IsoDate }) {
  const { m, fmt } = useI18n();
  const sv = m.saving;
  const current = prompt.start <= today && today <= prompt.end;
  return (
    <div className="-mx-4 mt-1.5 flex items-center gap-3 border-t border-border px-4 pt-3">
      <IconCircle icon="download" tone="brand" />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="text-row font-semibold">{sv.waiting(fmt.money(prompt.savingsPence))}</span>
        <span className="truncate text-caption text-muted">{current ? sv.thisBudgetsSavings : sv.savingsFor(fmt.periodRange(prompt.start, prompt.end))}</span>
      </div>
      <Link
        href={`/budget/move?period=${prompt.periodId}`}
        className={`${hitArea} flex h-9 shrink-0 items-center rounded-pill bg-accent px-3.5 text-label font-semibold text-accent-ink ${focusRing}`}
      >
        {sv.move}
      </Link>
    </div>
  );
}

/** "38% of £5,000" (or "No target") and "by June 2027" (or "No date"). */
export function targetLine(fund: FundView, m: Messages, fmt: Format): [string, string | undefined] {
  const sv = m.saving;
  const by = fund.targetDate ? sv.byMonth(fmt.monthYear(fund.targetDate.slice(0, 7) as YearMonth)) : undefined;
  if (fund.targetPence === null) return [sv.noTarget, by];
  return [sv.target(fund.progressPercent ?? 0, fmt.moneyTrim(fund.targetPence)), by ?? sv.noDate];
}

/** One fund (F1): its own icon and colour, name and amount, a 6 bar, the target line, and ⋯ (F2). */
function FundRow({ fund, colour, canMove, onOpen }: { fund: FundView; colour: Series; canMove: boolean; onOpen: (sheet: Sheet) => void }) {
  const { m, fmt } = useI18n();
  const [left, right] = targetLine(fund, m, fmt);
  // No target: the bar is full while it holds money (F1's Investment).
  const pct = fund.targetPence === null ? (fund.balancePence > 0 ? 100 : 0) : Math.max(0, Math.min(100, fund.progressPercent ?? 0));
  const holds = fund.balancePence > 0;
  return (
    <ListRow
      href={`/budget/funds/${fund.id}`}
      icon={<IconCircle icon={fundIcon(fund)} tone={colour} />}
      title={fund.name}
      strong
      amount={fmt.money(fund.balancePence)}
      amountTone={fund.balancePence < 0 ? "over" : "default"}
      bar={{ valuePercent: pct, size: "row", colour, remember: `fund-row:${fund.id}` }}
      detail={left}
      detailEnd={right}
      trailing={<FundMenu fund={fund} canMove={canMove && holds} onOpen={onOpen} />}
    />
  );
}

/** F2: Add money, Withdraw, Move to another fund, Edit, then Delete fund, last and red, after a divider. */
export function FundMenu({ fund, canMove, onOpen, look = "bare" }: { fund: FundView; canMove: boolean; onOpen: (sheet: Sheet) => void; look?: "bare" | "filled" }) {
  const { m } = useI18n();
  const sv = m.saving;
  const holds = fund.balancePence > 0;
  return (
    <PopoverMenu
      label={sv.moreFor(fund.name)}
      look={look}
      items={[
        { label: sv.addMoney, icon: "plus", onSelect: () => onOpen("contribution") },
        ...(holds ? [{ label: sv.withdraw, icon: "minus" as const, onSelect: () => onOpen("withdrawal") }] : []),
        ...(canMove ? [{ label: sv.moveToAnother, icon: "move" as const, onSelect: () => onOpen("transfer") }] : []),
        { label: sv.editShort, icon: "edit", href: `/budget/funds/${fund.id}/edit` },
        ...(fund.kind === "saving" ? [{ label: sv.deleteFund, icon: "trash" as const, onSelect: () => onOpen("delete"), tone: "danger" as const }] : []),
      ]}
    />
  );
}

/**
 * Delete fund asks first (it can't be undone). A fund that still holds money says to withdraw or move it,
 * with no Delete: deleting never moves money as a side effect.
 */
export function DeleteFundSheet({ fund, onClose, onDeleted }: { fund: FundView; onClose: () => void; onDeleted?: () => void }) {
  const { m, fmt } = useI18n();
  const sv = m.saving;
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const holds = fund.balancePence !== 0;

  async function remove() {
    setBusy(true);
    try {
      const result = await deleteFundAction(fund.id);
      if (result.error) return setError(result.error);
      onClose();
      if (onDeleted) onDeleted();
      else router.refresh();
    } catch {
      setError(sv.failed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <BottomSheet
      open
      role="alertdialog"
      title={sv.deleteFundTitle(fund.name)}
      description={holds ? sv.deleteFundHolds(fund.name, fmt.money(fund.balancePence)) : sv.deleteFundBody}
      onClose={onClose}
      dismiss="none"
    >
      {error ? <FormError>{error}</FormError> : null}
      <div className="flex flex-col gap-2 pb-4">
        {holds ? null : (
          <Button size="bottom" variant="danger" disabled={busy} onClick={() => void remove()}>
            {sv.deleteFundConfirm}
          </Button>
        )}
        <Button size="bottom" variant="text" onClick={onClose}>
          {holds ? m.common.close : m.common.keepIt}
        </Button>
      </div>
    </BottomSheet>
  );
}
