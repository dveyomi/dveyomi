"use client";

import type { ReactNode } from "react";
import { Button, Card, Icon, IconButton, IconCircle, ListCard, PickerRow, ProgressBar, Skeleton, SkeletonForm, Tip, type IconName, type Series } from "@/components/ds";
import { useI18n } from "@/i18n/client";
import { flagFor, payoffMonth } from "@/lib/calc";
import { formFacts } from "@/lib/formFacts";
import { fundIcon, parseColour } from "./categoryIcon";
import { debtIcon } from "./debtParts";
import { fundPlan } from "./FundScreen";
import { FromAddress, LoadingScreen, ListLoading, RowsLoading, idAfter } from "./loadingParts";
import { debtFromFacts, fundFromFacts } from "./lookLoading";
import { targetLine } from "./SavingTab";

/**
 * A fund's (F3) and a debt's (G3) own screens while they load (R111): the name, amount, bar and plan are what
 * the app's frame knows; the money in and out, or the payments, are rows in their shapes.
 */

type Known = {
  icon: IconName;
  colour: Series;
  name: string;
  amount: string;
  over?: boolean;
  left: string;
  right?: string;
  percent: number;
  plan: ReactNode;
};

function PlaceLoading({ backLabel, backHref, moreLabel, caption, known, buttons, middle, listTitle }: { backLabel: string; backHref: string; moreLabel: string; caption: string; known: Known | null; buttons: [string, string]; middle?: ReactNode; listTitle: string }) {
  return (
    <div className="flex flex-col gap-4 pb-6">
      <div className="flex items-center justify-between">
        <IconButton icon="back" label={backLabel} href={backHref} />
        <IconButton icon="more" label={moreLabel} onClick={() => {}} disabled />
      </div>
      <SkeletonForm>
        <div className="flex flex-col items-center text-center">
          {known ? <IconCircle icon={known.icon} tone={known.colour} size="xl" /> : <Skeleton shape="circle" height="size-14" />}
          <h1 className="mt-2 flex max-w-full items-center text-heading font-semibold">
            {known ? <span className="truncate">{known.name}</span> : <LineRoom width="w-28" height="h-4" />}
          </h1>
          <span className="mt-2.5 text-caption text-muted">{caption}</span>
          <span className={`flex items-center text-hero font-semibold tracking-tight tabular-nums ${known?.over ? "text-danger-fg" : ""}`}>{known ? known.amount : <LineRoom width="w-36" height="h-8.5" />}</span>
        </div>
        <Card>
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2 text-label tabular-nums">
              {known ? (
                <>
                  <span className="min-w-0 truncate font-semibold">{known.left}</span>
                  {known.right ? <span className="shrink-0 text-muted">{known.right}</span> : null}
                </>
              ) : (
                <LineRoom width="w-40" height="h-3" />
              )}
            </div>
            {known ? <ProgressBar valuePercent={known.percent} size="summary" colour={known.colour} /> : <Skeleton shape="block" height="h-bar" radius="pill" />}
            {known?.plan}
          </div>
        </Card>
        <div className="grid grid-cols-2 gap-2">
          <Button size="bottom" variant="primary" disabled>
            {buttons[0]}
          </Button>
          <Button size="bottom" variant="tonal" disabled>
            {buttons[1]}
          </Button>
        </div>
        {middle}
        <section className="flex flex-col gap-2">
          <h2 className="mx-1 mt-1 text-label font-semibold text-muted">{listTitle}</h2>
          <ListLoading n={3} />
        </section>
      </SkeletonForm>
    </div>
  );
}

/** A shape in a line of text, keeping the line's own height. */
function LineRoom({ width, height }: { width: string; height: string }) {
  return (
    <>
      {"\u00a0"}
      <Skeleton shape="line" width={width} height={height} />
    </>
  );
}

const share = (percent: number) => Math.max(0, Math.min(100, percent));

export function FundLoading() {
  const { m, fmt } = useI18n();
  const sv = m.saving;
  const draw = (path: string) => {
    const facts = formFacts();
    const fund = fundFromFacts(idAfter(path, "funds"));
    let known: Known | null = null;
    if (fund && facts) {
      const [left, right] = targetLine(fund, m, fmt);
      const plan = fundPlan(fund, facts.today, null, m, fmt);
      const percent = fund.targetPence === null ? (fund.balancePence > 0 ? 100 : 0) : share(fund.progressPercent ?? 0);
      known = { icon: fundIcon(fund), colour: parseColour(fund.colour) ?? 1, name: fund.name, amount: fmt.money(fund.balancePence), over: fund.balancePence < 0, left, right, percent, plan: plan ? <Tip tone="info">{plan}</Tip> : null };
    }
    return <PlaceLoading backLabel={sv.backToFunds} backHref="/budget?tab=saving" moreLabel={sv.moreFor(known?.name ?? "")} caption={sv.saved} known={known} buttons={[sv.addMoney, sv.withdraw]} listTitle={sv.moneyInOut} />;
  };
  return <FromAddress draw={draw} />;
}

export function DebtLoading() {
  const { m, fmt } = useI18n();
  const d = m.debts;
  const draw = (path: string) => {
    const facts = formFacts();
    const debt = debtFromFacts(idAfter(path, "debts"));
    let known: Known | null = null;
    if (debt && facts) {
      const month = payoffMonth(debt.leftPence, debt.monthlyPence, facts.today);
      known = {
        icon: debtIcon(debt),
        colour: parseColour(debt.colour) ?? 1,
        name: debt.name,
        amount: fmt.money(debt.leftPence),
        left: d.paidOfCard(fmt.moneyTrim(Math.max(0, debt.paidPence)), fmt.moneyTrim(debt.owedPence)),
        right: debt.monthlyPence ? d.perMonth(fmt.moneyTrim(debt.monthlyPence)) : undefined,
        percent: share(debt.percent),
        plan:
          month && debt.monthlyPence && debt.leftPence > 0 ? (
            <Tip tone="info" plain>
              {d.plan(fmt.moneyTrim(debt.monthlyPence), fmt.monthYear(month))}
            </Tip>
          ) : null,
      };
    }
    const rule = debt?.rules[0]?.name;
    const recurring = (
      <ListCard startsWith="row">
        <div className="flex min-h-picker items-center gap-3 text-row text-muted">
          <Icon name="repeat" size="md" />
          <span className="min-w-0 flex-1 truncate">{d.recurringPayment}</span>
          {debt ? <span className={`max-w-1/2 min-w-0 truncate font-semibold ${rule ? "text-text" : "text-accent-fg"}`}>{rule ?? d.linkOne}</span> : <Skeleton shape="line" width="w-22" height="h-3.5" />}
        </div>
      </ListCard>
    );
    return (
      <PlaceLoading
        backLabel={d.backToDebts}
        backHref="/budget?tab=debts"
        moreLabel={d.moreFor(known?.name ?? "")}
        caption={debt?.leftPence === 0 ? d.paidOffOn : d.leftToPay}
        known={known}
        buttons={[d.logPayment, d.adjustBalance]}
        middle={recurring}
        listTitle={d.payments}
      />
    );
  };
  return <FromAddress draw={draw} />;
}

/** Paid off: its title, then rows. */
export function PaidOffLoading() {
  const { m } = useI18n();
  return (
    <LoadingScreen kind="back" title={m.debts.paidOff} backHref="/budget?tab=debts">
      <ListLoading n={2} />
    </LoadingScreen>
  );
}

/** The trip FundToTrip opens on: one without money of its own, named like the fund if there is one. */
function tripFor(fundName: string) {
  const open = (formFacts()?.trips ?? []).filter((t) => t.fundId === null);
  const [fund, like] = [fundName.toLowerCase(), (name: string) => name.toLowerCase()];
  return { trip: open.find((t) => like(t.name).includes(fund) || fund.includes(like(t.name))) ?? open[0], many: open.length > 1 };
}

/** Turn a fund into a trip: the fund, the trip and the first steps are real. Nothing is drawn under the list whose length isn't known. */
export function FundToTripLoading() {
  const { m, fmt } = useI18n();
  const t_ = m.trips;
  const heading = "mx-1 -mb-2 text-label font-semibold text-muted";
  const draw = (path: string) => {
    const id = idAfter(path, "funds");
    const fund = fundFromFacts(id);
    const { trip, many } = tripFor(fund?.name ?? "");
    const flag = trip ? (trip.flag ?? flagFor(trip.name)) : null;
    return (
      <LoadingScreen kind="close" title={t_.turnIntoTrip} backHref={id ? `/budget/funds/${id}` : "/budget?tab=saving"}>
        <Card>
          {fund && trip ? (
            <div className="flex items-center gap-3">
              <IconCircle icon="wallet" tone="brand" />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-row font-semibold text-text">{t_.convertTitle(fund.name, `${flag ?? "✈"} ${trip.name}`)}</span>
                <span className="text-caption text-muted">{t_.convertBecomes(`${fmt.dayMonth(trip.startDate)} – ${fmt.dayMonth(trip.endDate)}`)}</span>
              </span>
              <span className="text-row font-semibold tabular-nums">{fmt.money(fund.balancePence)}</span>
            </div>
          ) : (
            <RowsLoading n={1} />
          )}
        </Card>
        {many && trip ? <PickerRow icon="plane" label={t_.whichTrip} value={trip.name} onOpen={() => {}} /> : null}
        <h2 className={heading}>{t_.convertSpentStep}</h2>
        <ListLoading n={1} icon={false} />
        <h2 className={heading}>{t_.convertBeforeStep}</h2>
        <ListLoading n={2} icon={false} />
        <div className="mt-auto pt-4 pb-2">
          <Button size="bottom" variant="primary" disabled>
            {t_.convertSubmit}
          </Button>
        </div>
      </LoadingScreen>
    );
  };
  return <FromAddress draw={draw} />;
}
