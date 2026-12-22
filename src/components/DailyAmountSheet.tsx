"use client";

import { useI18n } from "@/i18n/client";
import { BottomSheet, Button } from "@/components/ds";
import { displaySafeToSpend, type BudgetSummary, type Period } from "@/lib/calc";

type Props = {
  open: boolean;
  onClose: () => void;
  summary: BudgetSummary;
  period: Period;
  /** Category names, to list what each need category holds back. */
  names: ReadonlyMap<string, string>;
  /** Every bill still due (the card's bills row), to tell the want-only figure apart when they differ. */
  allBillsPence: number;
  /** A budget that starts short: ST1e puts "Your plan" and "Over last budget" on top (R112). */
  startsShortPence?: number;
};

type Row = { label: string; detail?: string; value: string; strong?: boolean; tone?: "warning" };

/**
 * D1i, "how it's worked out" (R4, R6): left to spend, less essentials still to buy (each need category
 * listed), less bills still due in want categories, is free to spend, ÷ the days left (today included).
 * A bill in a need category is inside essentials, so when the card's bills row counts more than this
 * sheet's bills, the row reads "Other bills still due".
 */
export function DailyAmountSheet({ open, onClose, summary, period, names, allBillsPence, startsShortPence = 0 }: Props) {
  const { m, fmt } = useI18n();
  const b = m.budget;
  const { perDayPence, belowZero } = displaySafeToSpend(summary);
  const essentials = summary.essentials
    .filter((e) => names.has(e.categoryId))
    .map((e) => `${names.get(e.categoryId)} ${fmt.money(e.pence)}`)
    .join(" · ");
  // ST1e: your plan − over last budget (− what's spent, once anything is) = Left to spend, then D1i's sum as it is.
  const short: Row[] =
    startsShortPence > 0
      ? [
          { label: b.yourPlan, value: fmt.money(summary.leftToSpendPence + summary.spentPence + startsShortPence) },
          { label: b.overLastBudget, detail: b.choseThisOne, value: `− ${fmt.money(startsShortPence)}`, tone: "warning" },
          ...(summary.spentPence > 0 ? [{ label: m.category.spent, value: `− ${fmt.money(summary.spentPence)}` }] : []),
        ]
      : [];
  const rows: Row[] = [
    ...short,
    { label: b.leftToSpend, value: fmt.money(summary.leftToSpendPence), strong: true },
    { label: b.essentialsLeft, detail: essentials || undefined, value: `− ${fmt.money(summary.essentialsPence)}` },
    {
      label: summary.billsDuePence === allBillsPence ? b.billsDue : b.otherBillsDue,
      detail:
        summary.billsDueCount > 0 && summary.billsDueLastDate
          ? b.billsBy(m.ds.payments(summary.billsDueCount), fmt.dayMonth(summary.billsDueLastDate))
          : undefined,
      value: `− ${fmt.money(summary.billsDuePence)}`,
    },
    { label: b.freeToSpend, value: fmt.money(Math.max(0, summary.freeToSpendPence)), strong: true },
    { label: b.daysLeftLabel, detail: b.todayTo(fmt.dayMonth(period.end)), value: `÷ ${summary.daysLeft}` },
  ];

  return (
    <BottomSheet open={open} onClose={onClose} title={b.perDay(fmt.money(perDayPence))} dismiss="none">
      <p className="-mt-2 text-label text-muted">{b.safeNote}</p>
      <ul aria-label={b.safeHow} className="tabular-nums">
        {rows.map(({ label, detail, value, strong, tone }) => (
          <li key={label} className="flex min-h-13 items-center justify-between gap-4 border-b border-border py-2 last:border-b-0">
            <span className="flex min-w-0 flex-col">
              <span className={`text-row ${strong ? "font-semibold" : "font-medium"}`}>{label}</span>
              {detail ? <span className="text-caption text-muted">{detail}</span> : null}
            </span>
            <span className={`shrink-0 text-right text-row font-semibold whitespace-nowrap ${tone === "warning" ? "text-warning-fg" : ""}`}>{value}</span>
          </li>
        ))}
      </ul>
      <p className="rounded-field bg-accent-tint px-3.5 py-3 text-label text-accent-tint-ink">{belowZero ? b.safeBelowZero(fmt.money(0)) : b.safeTip}</p>
      <div className="pt-1 pb-4">
        <Button size="bottom" variant="primary" onClick={onClose}>
          {m.common.done}
        </Button>
      </div>
    </BottomSheet>
  );
}
