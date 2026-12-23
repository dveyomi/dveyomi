"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button, FormError, ListPickerSheet, PickerRow, ScreenHeader, Tip } from "@/components/ds";
import { PayChoices } from "@/components/PayChoices";
import { useI18n } from "@/i18n/client";
import type { Messages } from "@/i18n/messages";
import { HOLIDAY_REGIONS, NONWORKING_RULES, type BankHoliday, type HolidayRegion, type IsoDate, type NonworkingRule, type PaySettings, type StoredPeriod } from "@/lib/calc";
import type { PaydayMove } from "@/lib/calc/payday";
import type { CurrencyCode } from "@/lib/locale";
import { nextBudgetLine, nonworkingExample } from "@/lib/budgetDatesLine";
import { savePaySettings } from "../settingsActions";

const pad = (n: number) => String(n).padStart(2, "0");

/** A move's reason: "a Sunday", or the bank holiday's name. */
function why(m: Messages, move: PaydayMove): string {
  return "holiday" in move ? move.holiday : m.editor.movedOnWeekday(move.weekday);
}

type Props = {
  today: IsoDate;
  pay: PaySettings;
  /** Every region's bank holidays, so a change of region shows its own dates at once. */
  holidays: readonly BankHoliday[];
  stored: readonly StoredPeriod[];
  currency: CurrencyCode;
};

/**
 * I6 · Budget dates: how you're paid, the rule for a payday off a working day (I6s), whose bank
 * holidays count (budgets in £ only, R122), months paid on a different day, and a line saying when the
 * next budget starts and why. Save keeps it all; budgets already stored keep their dates.
 */
export function BudgetDates({ today, pay: saved, holidays: allHolidays, stored, currency }: Props) {
  const { m, fmt } = useI18n();
  const p = m.prefs;
  const router = useRouter();
  const [pay, setPay] = useState(saved);
  const [sheet, setSheet] = useState<"rule" | "region" | "month" | { month: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, start] = useTransition();
  const region = currency === "GBP" ? pay.region : null;
  const holidays = region ? allHolidays.filter((h) => h.region === region) : [];
  const effective = { ...pay, region };
  const monthName = (month: number) => fmt.month(`2026-${pad(month)}`);
  const line = nextBudgetLine(today, effective, holidays, stored);
  const example = nonworkingExample(today, effective, holidays);
  const months = Object.keys(pay.overrides).map(Number).sort((a, b) => a - b);
  const setOverride = (month: number, day: number | null) => {
    const overrides = { ...pay.overrides };
    if (day === null) delete overrides[month];
    else overrides[month] = day;
    setPay({ ...pay, overrides });
  };
  const save = () =>
    start(async () => {
      setError(null);
      // Not in £, the region isn't used (R122) but is kept, so moving to £ later has one (the profile default).
      const res = await savePaySettings(currency === "GBP" ? pay : { ...pay, region: pay.region ?? "england-and-wales" });
      if ("error" in res) setError(res.error);
      else router.push("/settings");
    });
  const ruleDetail = (rule: NonworkingRule) =>
    rule === "none"
      ? p.ruleNoneBody
      : example
        ? `${p.ruleExample(fmt.shortDate(example.date), fmt.shortDate(example[rule]))}${rule === "before" ? ` · ${p.mostEmployers}` : ""}`
        : undefined;
  const editing = typeof sheet === "object" && sheet !== null ? sheet.month : null;
  return (
    <div className="flex flex-col gap-4 pb-24">
      <ScreenHeader kind="back" title={p.budgetDates} backHref="/settings" />
      <div className="flex flex-col gap-2">
        <span className="px-1 text-label font-semibold text-muted">{p.eachBudgetStarts}</span>
        <PayChoices pay={pay} onChange={setPay} today={today} holidays={holidays} hideLabel />
      </div>
      {pay.schedule === "last_working_day" ? null : (
        <div className="flex flex-col gap-2">
          <span className="px-1 text-label font-semibold text-muted">{p.notWorkingDay}</span>
          <PickerRow wideLabel label={p.weekendOrHoliday} value={p.ruleValue[pay.nonworking]} onOpen={() => setSheet("rule")} />
          {currency === "GBP" ? (
            <PickerRow wideLabel label={p.bankHolidays} value={pay.region ? p.regions[pay.region] : p.regions["england-and-wales"]} onOpen={() => setSheet("region")} />
          ) : null}
        </div>
      )}
      {pay.schedule === "monthly_date" ? (
        <div className="flex flex-col gap-2">
          <span className="px-1 text-label font-semibold text-muted">{p.differentDay}</span>
          {months.map((month) => (
            <PickerRow key={month} label={monthName(month)} value={p.payValue.monthly_date(pay.overrides[month]!)} onOpen={() => setSheet({ month })} />
          ))}
          {months.length < 12 ? (
            <Button size="card" variant="text" className="self-start px-0" onClick={() => setSheet("month")}>
              {p.addMonth}
            </Button>
          ) : null}
        </div>
      ) : null}
      <Tip tone="info">
        {p.nextStarts}
        <b className="font-semibold">{fmt.shortDate(line.start)}</b>
        {line.startMove ? p.movedBecause(fmt.month(line.startMove.month), line.startMove.day, why(m, line.startMove)) : "."}
        {p.runsTo(fmt.shortDate(line.end))}
        {line.endMove
          ? p.endMovedBecause(fmt.dayMonth(`${line.endMove.month}-${pad(line.endMove.day)}`), why(m, line.endMove), fmt.month(line.endMove.month), fmt.shortDate(line.nextStart))
          : "."}
      </Tip>
      <FormError>{error}</FormError>
      <div className="fixed inset-x-4 bottom-7 z-30 mx-auto max-w-phone">
        <Button size="bottom" variant="primary" onClick={save} disabled={saving} aria-busy={saving}>
          {m.common.save}
        </Button>
      </div>
      <ListPickerSheet<NonworkingRule>
        title={p.ruleSheetTitle}
        open={sheet === "rule"}
        onClose={() => setSheet(null)}
        value={pay.nonworking}
        onChange={(nonworking) => setPay({ ...pay, nonworking })}
        options={NONWORKING_RULES.map((rule) => ({ value: rule, name: p.ruleTitle[rule], detail: ruleDetail(rule) }))}
      />
      <ListPickerSheet<HolidayRegion>
        title={p.bankHolidays}
        subtitle={p.regionSub}
        open={sheet === "region"}
        onClose={() => setSheet(null)}
        value={pay.region ?? "england-and-wales"}
        onChange={(r) => setPay({ ...pay, region: r })}
        options={HOLIDAY_REGIONS.map((r) => ({ value: r, name: p.regions[r] }))}
      />
      <ListPickerSheet<string>
        look="check"
        title={p.pickMonth}
        open={sheet === "month"}
        onClose={() => setSheet(null)}
        value=""
        onChange={(v) => {
          const month = Number(v);
          setOverride(month, pay.overrides[month] ?? pay.startDay);
          setSheet({ month });
        }}
        options={Array.from({ length: 12 }, (_, i) => i + 1)
          .filter((mo) => pay.overrides[mo] === undefined)
          .map((mo) => ({ value: String(mo), name: monthName(mo) }))}
      />
      {editing !== null ? (
        <ListPickerSheet<string>
          look="check"
          title={p.overrideTitle(monthName(editing))}
          open
          onClose={() => setSheet(null)}
          value={String(pay.overrides[editing] ?? pay.startDay)}
          onChange={(v) => setOverride(editing, Number(v))}
          options={Array.from({ length: 31 }, (_, i) => ({ value: String(i + 1), name: p.payValue.monthly_date(i + 1) }))}
          footer={
            <Button
              size="card"
              variant="dangerText"
              onClick={() => {
                setOverride(editing, null);
                setSheet(null);
              }}
            >
              {p.removeMonth(monthName(editing))}
            </Button>
          }
        />
      ) : null}
    </div>
  );
}
