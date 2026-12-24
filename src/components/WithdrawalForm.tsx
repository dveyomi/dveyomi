"use client";

import { useI18n } from "@/i18n/client";
import { useEffect, useId, useMemo, useRef, useState, useTransition, type FormEvent } from "react";
import { deleteWithdrawalAction, saveWithdrawalAction } from "@/app/(app)/expenses/cash/actions";
import { AmountHero, BottomSheet, Button, CategoryPill, DatePickerSheet, FieldError, FormError, ListPickerSheet, PickerRow, RowInput, TextInput, Tip } from "@/components/ds";
import { isIsoDate } from "@/lib/validation/expense";
import { rateText } from "@/lib/calc";
import { cashCurrencyOptions, localToInputText, parseLocal, symbolOf } from "@/lib/cashCurrency";
import { CURRENCIES } from "@/lib/locale";
import { MAX_NOTE_LENGTH, validateWithdrawal, type WithdrawalField } from "@/lib/validation/cash";

export type WithdrawalFormValues = {
  date: string;
  currency: string;
  /** Hundredths, or null for a new withdrawal. */
  localAmount: number | null;
  homeAmount: number | null;
  note: string;
  /** Paid from this fund (a trip's money); null for the monthly budget, undefined to follow the date. */
  fundId?: string | null;
};

/** A trip that has its own money, for Paid from. */
export type TripMoney = { fundId: string; name: string; startDate: string; endDate: string; /** What is in the trip's pot now, for "The trip's money goes to …" (H3-14). */ balancePence?: number };

type WithdrawalFormProps = {
  /** null for a new withdrawal. */
  id: string | null;
  initial: WithdrawalFormValues;
  /** Some of its cash is spent: only the note can change, and it can't be deleted. */
  used: boolean;
  /** Today, so the date reads "Today, 13 Dec". */
  today?: string;
  /** Trips with their own money: during one, cash is paid from it by default (option A). */
  tripMoney?: TripMoney[];
  /** Opened from a trip with no budget (H3-14n, R141): there is nothing to choose, so Paid from is shown as My monthly budget. */
  fromBudgetOnly?: boolean;
};

/**
 * Take out cash, or edit a withdrawal (spec 2026-12-11): what you got in the
 * local currency and what your bank charged, with the rate this gives. In the
 * home currency it's one amount.
 */
export function WithdrawalForm({ id, initial, used, today, tripMoney = [], fromBudgetOnly = false }: WithdrawalFormProps) {
  const i18n = useI18n();
  const { m, fmt, locale, currency: home } = i18n;
  const c = m.cash;
  const [date, setDate] = useState(initial.date);
  const [code, setCode] = useState(initial.currency);
  const [localText, setLocalText] = useState(() =>
    initial.localAmount === null ? "" : code === home ? fmt.inputText(initial.localAmount) : localToInputText(initial.localAmount, code),
  );
  const [homeText, setHomeText] = useState(() => (initial.homeAmount === null ? "" : fmt.inputText(initial.homeAmount)));
  const [note, setNote] = useState(initial.note);
  const [paidFrom, setPaidFrom] = useState<string | null>(fromBudgetOnly ? "" : initial.fundId === undefined ? null : (initial.fundId ?? ""));
  const [error, setError] = useState<{ message: string; field?: WithdrawalField } | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, startBusy] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  const options = useMemo(() => cashCurrencyOptions(locale, home).map((o) => ({ value: o.code, name: o.name })), [locale, home]);
  const [sheet, setSheet] = useState<"currency" | "date" | null>(null);
  const fromId = useId();
  const dateShown = isIsoDate(date) ? (today ? fmt.dateLabel(date, today) : fmt.dayMonthYear(date)) : "";

  useEffect(() => {
    if (error?.field) formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [error]);

  const isHome = code === home;
  const localAmount = isHome ? fmt.parse(localText) : parseLocal(localText, code);
  const homeAmount = isHome ? localAmount : fmt.parse(homeText);
  // A trip's pot pays only what it holds: an empty pot (no money set aside), or one holding less than this
  // cash, leaves it on the monthly budget, so the cash you spend still counts somewhere.
  const covers = (t: TripMoney) => t.balancePence === undefined || (t.balancePence > 0 && (homeAmount ?? 0) <= t.balancePence);
  const tripOn = (d: string) => tripMoney.find((t) => t.startDate <= d && d <= t.endDate && covers(t))?.fundId ?? "";
  const fundId = paidFrom ?? tripOn(date);
  const paidTrip = tripMoney.find((t) => t.fundId === fundId);
  // Picked by hand on a new withdrawal (an edit keeping its pot is left alone).
  const shortTrip = paidTrip && paidTrip.fundId !== initial.fundId && !covers(paidTrip) ? paidTrip : null;
  const fieldError = (field: WithdrawalField) => (error?.field === field ? error.message : null);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    const values = { date, currency: code, localAmount, homeAmount, note, ...(tripMoney.length > 0 || initial.fundId !== undefined ? { fundId: fundId || null } : {}) };
    const checked = validateWithdrawal(values, home, i18n);
    if (!checked.ok) return setError({ message: checked.error, field: checked.field });
    if (shortTrip) return setError({ message: c.fundShort(shortTrip.name, fmt.money(Math.max(shortTrip.balancePence ?? 0, 0))) });
    setError(null);
    startBusy(async () => {
      const result = await saveWithdrawalAction(id, values);
      if (result) setError({ message: result.error, field: result.field });
    });
  }

  function remove() {
    setConfirming(false);
    if (!id) return;
    startBusy(async () => {
      const result = await deleteWithdrawalAction(id);
      if (result?.error) setError({ message: result.error });
    });
  }

  const symbol = symbolOf(code, locale);
  const fmtHome = (pence: number) => fmt.money(pence);
  const tripLeft = paidTrip?.balancePence;
  const moves = fromBudgetOnly
    ? c.notSpendingYet
    : homeAmount && homeAmount > 0
      ? paidTrip
        ? tripLeft !== undefined
          ? c.movesFromTrip(fmtHome(homeAmount), paidTrip.name, fmtHome(tripLeft - homeAmount))
          : c.fromTripNote(paidTrip.name)
        : c.movesFromBudget(fmtHome(homeAmount))
      : paidTrip
        ? c.fromTripNote(paidTrip.name)
        : c.fromBudgetNote;
  const homeWord = c.homeWords[home] ?? home;

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="flex flex-1 flex-col gap-4">
      {error && !error.field ? <FormError>{error.message}</FormError> : null}
      {used ? <Tip tone="info">{c.used}</Tip> : null}
      <AmountHero
        key={code}
        label={isHome ? c.amount : c.youGotMachine}
        size="form"
        caption={isHome ? undefined : c.youGotMachine}
        symbol={symbol}
        placeholder={`${symbol}0`}
        value={localText}
        onChange={(t) => {
          if (used) return;
          setLocalText(t);
          if (error?.field === "localAmount") setError(null);
        }}
        error={fieldError("localAmount") ?? undefined}
        disabled={used}
      />
      {isHome ? null : (
        <div className="flex flex-col gap-1.5">
          <RowInput
            label={c.bankTook}
            inputMode="decimal"
            autoComplete="off"
            placeholder={fmt.money(0)}
            value={homeText}
            onChange={(e) => {
              setHomeText(e.target.value);
              if (error?.field === "homeAmount") setError(null);
            }}
            error={fieldError("homeAmount") ?? undefined}
            disabled={used}
          />
          {localAmount && homeAmount ? (
            <p aria-live="polite" className="px-1 text-caption text-muted">
              {c.rateFees(`${CURRENCIES[home].symbol}1 = ${symbol}${rateText(localAmount, homeAmount)}`, homeWord)}
            </p>
          ) : null}
        </div>
      )}
      {used ? null : <PickerRow label={c.currency} value={`${code} · ${options.find((o) => o.value === code)?.name ?? code}`} onOpen={() => setSheet("currency")} />}
      {fromBudgetOnly ? (
        <PickerRow look="fixed" label={c.paidFrom} value={c.monthlyBudget} testId="paid-from" />
      ) : tripMoney.length > 0 ? (
        <div role="group" aria-labelledby={fromId} className="flex flex-col gap-2">
          <span id={fromId} className="text-label font-semibold text-muted">
            {c.paidFrom}
          </span>
          <div className="flex flex-wrap gap-2">
            {tripMoney.map((t) => (
              <CategoryPill key={t.fundId} name={c.tripChip(t.name)} colour="brand" selected={fundId === t.fundId} onClick={() => !used && setPaidFrom(t.fundId)} />
            ))}
            <CategoryPill name={c.monthlyBudget} colour="brand" selected={fundId === ""} onClick={() => !used && setPaidFrom("")} />
          </div>
        </div>
      ) : null}
      {used ? null : <PickerRow label={c.date} value={dateShown || m.trips.choose} onOpen={() => setSheet("date")} />}
      {fieldError("date") ? <FieldError>{fieldError("date")}</FieldError> : null}
      <TextInput
        label={c.noteOptional}
        placeholder={c.noteOptional}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        error={fieldError("note") ?? undefined}
        maxLength={MAX_NOTE_LENGTH}
        autoComplete="off"
      />
      {used ? null : <Tip tone="info">{moves}</Tip>}
      {/* DSR §7: Delete beside Save is the ds danger button, as on an expense and a recurring payment. */}
      <div className="mt-auto flex gap-2.5 pt-4">
        {id && !used ? (
          <Button size="bottom" variant="danger" onClick={() => setConfirming(true)} disabled={busy}>
            {m.common.delete}
          </Button>
        ) : null}
        <Button size="bottom" variant="primary" type="submit" className="flex-1" disabled={busy}>
          {busy ? c.saving : id ? c.save : c.newTitle}
        </Button>
      </div>
      <ListPickerSheet
        title={c.currency}
        open={sheet === "currency"}
        onClose={() => setSheet(null)}
        options={options.map((o) => ({ value: o.value, name: o.name, detail: o.value }))}
        value={code}
        pickCloses
        onChange={(v) => {
          setCode(v);
          if (error?.field) setError(null);
        }}
      />
      {today ? (
        <DatePickerSheet title={c.date} open={sheet === "date"} onClose={() => setSheet(null)} today={today} value={isIsoDate(date) ? date : today} max={today} onChange={setDate} />
      ) : null}
      <BottomSheet open={confirming} onClose={() => setConfirming(false)} title={c.deleteTitle} role="alertdialog" dismiss="none" description={c.deleteBody}>
        <div className="flex flex-col gap-2">
          <Button size="bottom" variant="danger" onClick={remove}>
            {c.delete}
          </Button>
          <Button size="bottom" variant="text" onClick={() => setConfirming(false)}>
            {m.common.keepIt}
          </Button>
        </div>
      </BottomSheet>
    </form>
  );
}
