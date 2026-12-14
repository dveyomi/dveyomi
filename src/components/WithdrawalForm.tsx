"use client";

import { useI18n } from "@/i18n/client";
import { useEffect, useMemo, useRef, useState, useTransition, type FormEvent } from "react";
import { deleteWithdrawalAction, saveWithdrawalAction } from "@/app/(app)/expenses/cash/actions";
import { AmountInput, ConfirmDialog, DateRow, FormActions, Notice, RowGroup, SelectRow, TextField } from "@/components/ui";
import { isIsoDate } from "@/lib/validation/expense";
import { rateText } from "@/lib/calc";
import { cashCurrencyOptions, localToInputText, parseLocal } from "@/lib/cashCurrency";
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
export type TripMoney = { fundId: string; name: string; startDate: string; endDate: string };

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
};

/**
 * Take out cash, or edit a withdrawal (spec 2026-12-11): what you got in the
 * local currency and what your bank charged, with the rate this gives. In the
 * home currency it's one amount.
 */
export function WithdrawalForm({ id, initial, used, today, tripMoney = [] }: WithdrawalFormProps) {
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
  const tripOn = (d: string) => tripMoney.find((t) => t.startDate <= d && d <= t.endDate)?.fundId ?? "";
  const [paidFrom, setPaidFrom] = useState<string | null>(initial.fundId === undefined ? null : (initial.fundId ?? ""));
  const fundId = paidFrom ?? tripOn(date);
  const paidTrip = tripMoney.find((t) => t.fundId === fundId);
  const [error, setError] = useState<{ message: string; field?: WithdrawalField } | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, startBusy] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  const options = useMemo(() => cashCurrencyOptions(locale, home).map((o) => ({ value: o.code, label: `${o.name} (${o.code})` })), [locale, home]);
  const dateShown = isIsoDate(date) ? (today ? fmt.dateLabel(date, today) : fmt.dayMonthYear(date)) : "";

  useEffect(() => {
    if (error?.field) formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [error]);

  const isHome = code === home;
  const localAmount = isHome ? fmt.parse(localText) : parseLocal(localText, code);
  const homeAmount = isHome ? localAmount : fmt.parse(homeText);
  const fieldError = (field: WithdrawalField) => (error?.field === field ? error.message : null);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    const values = { date, currency: code, localAmount, homeAmount, note, ...(tripMoney.length > 0 || initial.fundId !== undefined ? { fundId: fundId || null } : {}) };
    const checked = validateWithdrawal(values, home, i18n);
    if (!checked.ok) return setError({ message: checked.error, field: checked.field });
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

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="flex flex-1 flex-col gap-4">
      {error && !error.field ? (
        <div role="alert">
          <Notice tone="danger">{error.message}</Notice>
        </div>
      ) : null}
      {used ? <Notice tone="neutral">{c.used}</Notice> : null}
      <AmountInput
        key={code}
        label={isHome ? c.amount : c.youGot}
        size="hero"
        hint={m.expenseForm.tapToType}
        code={code}
        value={localText}
        onChange={(t) => {
          setLocalText(t);
          if (error?.field === "localAmount") setError(null);
        }}
        error={fieldError("localAmount")}
        disabled={used}
        autoFocus={!id}
      />
      {isHome ? null : (
        <AmountInput
          label={c.bankCharged}
          hint={c.bankChargedHint}
          value={homeText}
          onChange={(t) => {
            setHomeText(t);
            if (error?.field === "homeAmount") setError(null);
          }}
          error={fieldError("homeAmount")}
          disabled={used}
        />
      )}
      {!isHome && localAmount && homeAmount ? (
        <p aria-live="polite" className="rounded-md border border-accent-fg/20 bg-accent-tint px-3.5 py-3 text-label text-accent-tint-ink">
          {c.rateLine(c.rate(`${CURRENCIES[home].symbol}1`, rateText(localAmount, homeAmount), code))}
        </p>
      ) : null}
      <DateRow label={c.date} shown={dateShown} value={date} max={today} onChange={setDate} error={fieldError("date")} disabled={used} />
      <TextField
        label={c.note}
        hideLabel
        value={note}
        onChange={(e) => setNote(e.target.value)}
        error={fieldError("note")}
        maxLength={MAX_NOTE_LENGTH}
        autoComplete="off"
        placeholder={c.notePlaceholder}
      />
      <RowGroup>
        <SelectRow
          label={c.currency}
          value={code}
          options={options}
          onChange={(v) => {
            setCode(v);
            if (error?.field) setError(null);
          }}
          error={fieldError("currency")}
          disabled={used}
        />
      </RowGroup>
      {tripMoney.length > 0 ? (
        <div className="flex flex-col gap-2">
          <RowGroup>
            <SelectRow
              label={c.paidFrom}
              icon="wallet"
              value={fundId}
              options={[...tripMoney.map((t) => ({ value: t.fundId, label: c.tripMoney(t.name) })), { value: "", label: c.monthlyBudget }]}
              onChange={setPaidFrom}
              disabled={used}
            />
          </RowGroup>
          <p className="text-caption text-muted">{paidTrip ? c.fromTripNote(paidTrip.name) : c.fromBudgetNote}</p>
        </div>
      ) : null}
      <FormActions
        primary={{ label: c.save, busy, busyLabel: c.saving }}
        secondary={{ label: c.cancel, href: "/expenses/cash", wideOnly: true }}
        remove={id && !used ? { label: c.delete, onClick: () => setConfirming(true), disabled: busy } : undefined}
      />
      <ConfirmDialog
        open={confirming}
        title={c.deleteTitle}
        body={c.deleteBody}
        confirmLabel={c.delete}
        cancelLabel={c.keep}
        tone="danger"
        onConfirm={remove}
        onCancel={() => setConfirming(false)}
      />
    </form>
  );
}
