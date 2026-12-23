"use client";

import { useState } from "react";
import { ChoiceCards, DatePickerSheet, ListPickerSheet, PickerRow } from "@/components/ds";
import { useI18n } from "@/i18n/client";
import { periodContaining, type BankHoliday, type IsoDate, type PaySchedule, type PaySettings } from "@/lib/calc";

const weekdayOf = (d: IsoDate) => new Date(`${d}T00:00:00Z`).getUTCDay();

/**
 * "Each budget starts" (I6) and "How are you paid?" (A2p): the three ways to be paid as radio cards,
 * then the Day of the month row (a day each month) or the A payday row (every 4 weeks; the others are
 * 28 days apart). The last working day needs neither.
 */
export function PayChoices({
  pay,
  onChange,
  today,
  holidays,
  hideLabel = false,
}: {
  pay: PaySettings;
  onChange: (pay: PaySettings) => void;
  today: IsoDate;
  holidays: readonly BankHoliday[];
  hideLabel?: boolean;
}) {
  const { m, fmt } = useI18n();
  const p = m.prefs;
  const [sheet, setSheet] = useState<"day" | "anchor" | null>(null);
  // Every 4 weeks starts from the next payday the current settings give, so its line has a real date.
  const anchor = pay.anchor ?? periodContaining(today, pay.schedule === "every_4_weeks" ? { ...pay, schedule: "monthly_date" } : pay, holidays).nextStart;
  const pick = (schedule: PaySchedule) => onChange({ ...pay, schedule, anchor: schedule === "every_4_weeks" ? anchor : null });
  return (
    <>
      <ChoiceCards<PaySchedule>
        look="radio"
        label={p.eachBudgetStarts}
        hideLabel={hideLabel}
        value={pay.schedule}
        onChange={pick}
        options={[
          { value: "monthly_date", title: p.scheduleTitle.monthly_date, body: p.monthlyBody(pay.startDay) },
          { value: "last_working_day", title: p.scheduleTitle.last_working_day, body: p.lastWorkingBody },
          { value: "every_4_weeks", title: p.scheduleTitle.every_4_weeks, body: p.fourWeeksBody(weekdayOf(anchor), fmt.dayMonth(anchor)) },
        ]}
      />
      {pay.schedule === "monthly_date" ? (
        <PickerRow label={p.dayOfMonth} value={p.payValue.monthly_date(pay.startDay)} onOpen={() => setSheet("day")} />
      ) : pay.schedule === "every_4_weeks" ? (
        <PickerRow icon="calendar" label={p.firstPayday} value={fmt.shortDate(anchor)} onOpen={() => setSheet("anchor")} />
      ) : null}
      <ListPickerSheet<string>
        look="check"
        title={p.dayOfMonth}
        open={sheet === "day"}
        onClose={() => setSheet(null)}
        value={String(pay.startDay)}
        onChange={(v) => onChange({ ...pay, startDay: Number(v) })}
        options={Array.from({ length: 31 }, (_, i) => ({ value: String(i + 1), name: p.payValue.monthly_date(i + 1) }))}
      />
      {sheet === "anchor" ? (
        <DatePickerSheet title={p.firstPayday} open onClose={() => setSheet(null)} today={today} value={anchor} onChange={(d) => onChange({ ...pay, anchor: d })} />
      ) : null}
    </>
  );
}
