"use client";

import { useI18n } from "@/i18n/client";
import { useEffect, useMemo, useRef, useState, useTransition, type FormEvent } from "react";
import { deleteWithdrawalAction, saveWithdrawalAction } from "@/app/(app)/expenses/cash/actions";
import { AmountInput, Button, ButtonLink, ConfirmDialog, Notice, Select, TextField } from "@/components/ui";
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
};

type WithdrawalFormProps = {
  /** null for a new withdrawal. */
  id: string | null;
  initial: WithdrawalFormValues;
  /** Some of its cash is spent: only the note can change, and it can't be deleted. */
  used: boolean;
};

/**
 * Take out cash, or edit a withdrawal (spec 2026-12-11): what you got in the
 * local currency and what your bank charged, with the rate this gives. In the
 * home currency it's one amount.
 */
export function WithdrawalForm({ id, initial, used }: WithdrawalFormProps) {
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
  const [error, setError] = useState<{ message: string; field?: WithdrawalField } | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, startBusy] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  const options = useMemo(() => cashCurrencyOptions(locale, home).map((o) => ({ value: o.code, label: `${o.name} (${o.code})` })), [locale, home]);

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
    const values = { date, currency: code, localAmount, homeAmount, note };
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
    <form ref={formRef} onSubmit={submit} noValidate className="flex flex-col gap-4">
      {error && !error.field ? (
        <div role="alert">
          <Notice tone="danger">{error.message}</Notice>
        </div>
      ) : null}
      {used ? <Notice tone="neutral">{c.used}</Notice> : null}
      <TextField label={c.date} type="date" value={date} onChange={(e) => setDate(e.target.value)} error={fieldError("date")} disabled={used} required />
      <Select
        label={c.currency}
        options={options}
        value={code}
        onChange={(e) => {
          setCode(e.target.value);
          if (error?.field) setError(null);
        }}
        error={fieldError("currency")}
        disabled={used}
      />
      <AmountInput
        key={code}
        label={isHome ? c.amount : c.youGot}
        code={code}
        value={localText}
        onChange={(t) => {
          setLocalText(t);
          if (error?.field === "localAmount") setError(null);
        }}
        error={fieldError("localAmount")}
        disabled={used}
      />
      {isHome ? null : (
        <>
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
          {localAmount && homeAmount ? (
            <p className="text-body text-muted" aria-live="polite">
              {c.rateLine(c.rate(`${CURRENCIES[home].symbol}1`, rateText(localAmount, homeAmount), code))}
            </p>
          ) : null}
        </>
      )}
      <TextField
        label={c.note}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        error={fieldError("note")}
        maxLength={MAX_NOTE_LENGTH}
        autoComplete="off"
        placeholder={c.notePlaceholder}
      />
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        {id && !used ? (
          <Button variant="ghost" onClick={() => setConfirming(true)} disabled={busy}>
            {c.delete}
          </Button>
        ) : null}
        <ButtonLink href="/expenses/cash" variant="secondary">
          {c.cancel}
        </ButtonLink>
        <Button variant="primary" type="submit" disabled={busy}>
          {busy ? c.saving : c.save}
        </Button>
      </div>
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
