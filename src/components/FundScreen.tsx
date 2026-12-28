"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { Button, Card, FadingAmount, FormError, IconButton, IconCircle, ListCard, ProgressBar, Tip } from "@/components/ds";
import { useI18n } from "@/i18n/client";
import type { Format } from "@/i18n/format";
import type { Messages } from "@/i18n/messages";
import { monthlyToTarget, type IsoDate, type YearMonth } from "@/lib/calc";
import type { FundHistoryItem, FundView } from "@/lib/data/funds";
import { fundIcon, parseColour } from "./categoryIcon";
import { FundMoneySheet, FundMoveSheet } from "./FundMoneySheet";
import { useFundToast, type FundToast } from "./fundToast";
import { DeleteFundSheet, FundMenu, targetLine } from "./SavingTab";

type Sheet = "contribution" | "withdrawal" | "transfer" | "delete";

/** A history row's words (F3): "Budget savings", "Added · From December spending", "Taken out · Car repair". */
function rowTitle(m: Messages, e: FundHistoryItem): string {
  const sv = m.saving;
  if (e.source === "expense") return e.title;
  if (e.source === "budget") return sv.budgetSavings;
  const title = e.source === "added" ? sv.added : sv.takenOut;
  return e.note ? sv.withNote(title, e.note) : title;
}

/** The plan under the bar: "£3,100 to go. At £200 a budget, about 16 budgets.", or the monthly amount to a target date. */
export function fundPlan(fund: FundView, today: IsoDate, perBudgetPence: number | null, m: Messages, fmt: Format): string | null {
  const sv = m.saving;
  if (fund.targetPence === null) return null;
  const toGo = fund.targetPence - fund.balancePence;
  if (toGo <= 0) return sv.reached;
  const monthly = monthlyToTarget(fund.targetPence, fund.balancePence, today, fund.targetDate);
  if (fund.targetDate && monthly !== null) return sv.plan(fmt.moneyTrim(monthly), fmt.monthYear(fund.targetDate.slice(0, 7) as YearMonth));
  if (perBudgetPence) return sv.toGo(fmt.moneyTrim(toGo), fmt.moneyTrim(perBudgetPence), Math.ceil(toGo / perBudgetPence));
  return sv.toGoOnly(fmt.moneyTrim(toGo));
}

/**
 * F3, a fund's own screen: Back to funds and ⋯ (F2), then its icon, name and what's saved; a card with the
 * progress, an 8 bar and the plan ("£3,100 to go. At £200 a budget, about 16 budgets.", or the monthly
 * amount to reach a target date); Add money (FA1) and Withdraw (FA2); and the money in and out.
 */
export function FundScreen({
  fund,
  others,
  today,
  leftToSpendPence,
  perBudgetPence,
}: {
  fund: FundView;
  /** The user's other funds, for Move to another fund. */
  others: { id: string; name: string }[];
  today: IsoDate;
  leftToSpendPence: number | null;
  /** What this fund got from the last budget's savings, for the plan; null or 0 without. */
  perBudgetPence: number | null;
}) {
  const { m, fmt } = useI18n();
  const sv = m.saving;
  const router = useRouter();
  const historyId = useId();
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const toast = useFundToast();
  const colour = parseColour(fund.colour) ?? 1;
  const [left, right] = targetLine(fund, m, fmt);
  const pct = fund.targetPence === null ? (fund.balancePence > 0 ? 100 : 0) : Math.max(0, Math.min(100, fund.progressPercent ?? 0));

  const plan = fundPlan(fund, today, perBudgetPence, m, fmt);

  function done(t: FundToast) {
    setSheet(null);
    toast.show(t);
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-4 pb-6">
      <div className="flex items-center justify-between">
        <IconButton icon="back" label={sv.backToFunds} href="/budget?tab=saving" />
        <FundMenu fund={fund} canMove={fund.balancePence > 0 && others.length > 0} onOpen={setSheet} look="filled" />
      </div>

      <div className="flex flex-col items-center text-center">
        <IconCircle icon={fundIcon(fund)} tone={colour} size="xl" />
        <h1 className="mt-2 max-w-full truncate text-heading font-semibold">{fund.name}</h1>
        <span className="mt-2.5 text-caption text-muted">{sv.saved}</span>
        <FadingAmount className={`text-hero font-semibold tracking-tight tabular-nums ${fund.balancePence < 0 ? "text-danger-fg" : ""}`} text={fmt.money(fund.balancePence)} remember={`fund:${fund.id}`} />
      </div>

      <Card>
        <div className="flex flex-col gap-2.5">
          <div className="flex justify-between gap-2 text-label tabular-nums">
            <span className="min-w-0 truncate font-semibold">{left}</span>
            {right ? <span className="shrink-0 text-muted">{right}</span> : null}
          </div>
          <ProgressBar valuePercent={pct} size="summary" colour={colour} remember={`fund-bar:${fund.id}`} />
          {plan ? <Tip tone="info">{plan}</Tip> : null}
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-2">
        <Button size="bottom" variant="primary" onClick={() => setSheet("contribution")}>
          {sv.addMoney}
        </Button>
        <Button size="bottom" variant="tonal" disabled={fund.balancePence <= 0} onClick={() => setSheet("withdrawal")}>
          {sv.withdraw}
        </Button>
      </div>

      {toast.problem ? <FormError>{toast.problem}</FormError> : null}

      <section aria-labelledby={historyId} className="flex flex-col gap-2">
        <h2 id={historyId} className="mx-1 mt-1 text-label font-semibold text-muted">
          {sv.moneyInOut}
        </h2>
        {fund.history.length === 0 && fund.openingPence === 0 ? (
          <Card>
            <p className="text-center text-body text-muted">{sv.noMoney}</p>
          </Card>
        ) : (
          <ListCard startsWith="row">
            <ul aria-labelledby={historyId} className="flex flex-col">
            {fund.history.map((e) => (
              <HistoryRow key={`${e.label}-${e.refId}`} title={rowTitle(m, e)} detail={fmt.shortDate(e.date)} direction={e.direction} pence={e.amountPence} />
            ))}
            {fund.openingPence > 0 ? <HistoryRow title={sv.alreadyAtStart} direction="in" pence={fund.openingPence} /> : null}
            </ul>
          </ListCard>
        )}
      </section>

      {sheet === "contribution" || sheet === "withdrawal" ? (
        <FundMoneySheet fund={fund} kind={sheet} today={today} leftToSpendPence={leftToSpendPence} onClose={() => setSheet(null)} onDone={done} />
      ) : null}
      {sheet === "transfer" ? <FundMoveSheet fund={fund} others={others} today={today} onClose={() => setSheet(null)} onDone={done} /> : null}
      {sheet === "delete" ? <DeleteFundSheet fund={fund} onClose={() => setSheet(null)} onDeleted={() => router.push("/budget?tab=saving")} /> : null}
      {toast.element}
    </div>
  );
}

/** One movement: a 36 Fill circle with an arrow, what it was over its date, the amount (green coming in). */
function HistoryRow({ title, detail, direction, pence }: { title: string; detail?: string; direction: "in" | "out"; pence: number }) {
  const { fmt } = useI18n();
  return (
    <li className="flex min-h-row items-center gap-3 border-b border-border last:border-b-0">
      <IconCircle icon={direction === "in" ? "arrow-up" : "arrow-down"} tone="neutral" />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-row font-medium">{title}</span>
        {detail ? <span className="truncate text-caption text-muted">{detail}</span> : null}
      </span>
      <span className={`shrink-0 text-row font-semibold whitespace-nowrap tabular-nums ${direction === "in" ? "text-positive-fg" : ""}`}>
        {direction === "in" ? "+" : "−"}
        {fmt.money(pence)}
      </span>
    </li>
  );
}
