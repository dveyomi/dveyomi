"use client";

import { useId, useState, type FormEvent } from "react";
import { addToFundAction, moveBetweenFundsAction, withdrawFromFundAction } from "@/app/(app)/budget/fundActions";
import { BottomSheet, Button, ChoiceCards, DatePickerSheet, FieldError, FormError, ListPickerSheet, PickerRow, TextInput } from "@/components/ds";
import { useI18n } from "@/i18n/client";
import type { IsoDate } from "@/lib/calc";
import { amountRequiredError } from "@/lib/validation/common";
import { MAX_FUND_NOTE_LENGTH, type ContributionSource, type WithdrawDestination } from "@/lib/validation/funds";
import type { FundToast } from "./fundToast";

type SheetFund = { id: string; name: string; balancePence: number; targetPence: number | null };
type Problem = { message: string; field?: string } | null;

/** The 13/600 Ink 2 label over a field (FA1's "Amount"), tied to the field by its id. */
function FieldLabel({ id, children }: { id: string; children: string }) {
  return (
    <label htmlFor={id} className="mb-2 block text-label font-semibold text-muted">
      {children}
    </label>
  );
}

/** Date and Note, the same on every fund sheet (C10s's fields). */
function DateAndNote({
  today,
  date,
  setDate,
  note,
  setNote,
  error,
}: {
  today: IsoDate;
  date: IsoDate;
  setDate: (d: IsoDate) => void;
  note: string;
  setNote: (n: string) => void;
  error: (field: string) => string | undefined;
}) {
  const { m, fmt } = useI18n();
  const sv = m.saving;
  const [picking, setPicking] = useState(false);
  return (
    <>
      <div className="flex flex-col gap-1.5">
        <PickerRow icon="calendar" label={sv.date} value={fmt.dateLabel(date, today)} onOpen={() => setPicking(true)} />
        <FieldError announce>{error("date")}</FieldError>
      </div>
      <TextInput
        label={sv.noteOptional}
        placeholder={sv.noteOptional}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        error={error("note")}
        maxLength={MAX_FUND_NOTE_LENGTH}
        autoComplete="off"
      />
      <DatePickerSheet title={sv.date} open={picking} onClose={() => setPicking(false)} today={today} value={date} max={today} onChange={setDate} />
    </>
  );
}

/**
 * FA1 and FA2 (R132), one sheet: the amount (with "of £5,000 target" or "of £1,900.00 saved" beside it), then
 * the question. Add money asks "Where is it from?": this month's spending money (the default; Left to spend
 * goes down, and past what is left the card says so and Money I already had is picked) or money already had.
 * Withdraw asks "Where does it go?": back into this month's spending money (the default; Left to spend goes
 * up) or just out; it can't take more than the fund holds. Then Date, Note and "Add £100.00" /
 * "Withdraw £100.00". On success `onDone` gets the toast, whose Undo takes it back.
 */
export function FundMoneySheet({
  fund,
  kind,
  today,
  leftToSpendPence,
  onClose,
  onDone,
}: {
  fund: SheetFund;
  kind: "contribution" | "withdrawal";
  today: IsoDate;
  /** This budget's Left to spend, for the before → after line; null with no budget. */
  leftToSpendPence: number | null;
  onClose: () => void;
  onDone: (toast: FundToast) => void;
}) {
  const i18n = useI18n();
  const { m, fmt } = i18n;
  const sv = m.saving;
  const f = m.expenseForm;
  const amountId = useId();
  const adding = kind === "contribution";
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(today);
  const [note, setNote] = useState("");
  const [pickedSource, setSource] = useState<ContributionSource | null>(null);
  const [destination, setDestination] = useState<WithdrawDestination>("spending");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem>(null);

  const amountPence = amount.trim() ? fmt.parse(amount) : null;
  const pastLeft = adding && amountPence !== null && leftToSpendPence !== null && amountPence > leftToSpendPence;
  const source: ContributionSource = pastLeft ? "elsewhere" : (pickedSource ?? "spending");
  const tooMuch = !adding && amountPence !== null && amountPence > fund.balancePence;
  const error = (field: string) =>
    field === "amount" && tooMuch ? sv.moreThanHolds(fmt.money(Math.max(0, fund.balancePence))) : problem?.field === field ? problem.message : undefined;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy || tooMuch) return;
    if (amountPence === null) return setProblem({ message: amountRequiredError(i18n, "25.00"), field: "amount" });
    setBusy(true);
    try {
      if (adding) {
        const result = await addToFundAction(fund.id, { amountPence, date, note, source });
        if (result.error) return setProblem({ message: result.error, field: result.field });
        onDone({ kind: "added", id: "id" in result ? String(result.id) : "", amountPence, name: fund.name, fromSpending: source === "spending" });
      } else {
        const result = await withdrawFromFundAction(fund.id, { amountPence, date, note, destination });
        if (result.error) return setProblem({ message: result.error, field: result.field });
        onDone({ kind: "withdrawn", undoId: result.undoId ?? "", amountPence, name: fund.name, toSpending: destination === "spending" });
      }
    } catch {
      setProblem({ message: sv.failed });
    } finally {
      setBusy(false);
    }
  }

  const left = leftToSpendPence;
  const change = amountPence ?? 0;
  const aside = adding
    ? fund.targetPence !== null
      ? sv.ofTarget(fmt.moneyTrim(fund.targetPence))
      : undefined
    : sv.ofSaved(fmt.money(Math.max(0, fund.balancePence)));
  const label = amountPence !== null ? (adding ? sv.addAmount(fmt.money(amountPence)) : sv.withdrawAmount(fmt.money(amountPence))) : adding ? sv.addMoney : sv.withdraw;

  return (
    <BottomSheet open onClose={onClose} title={adding ? sv.addMoneyTo(fund.name) : sv.withdrawFrom(fund.name)} dismiss="cancel">
      <form onSubmit={(e) => void submit(e)} noValidate aria-busy={busy || undefined} className="flex flex-col gap-3.5">
        <div className="flex flex-wrap">
          <div className="basis-full">
            <FieldLabel id={amountId}>{sv.amount}</FieldLabel>
          </div>
          <div className="basis-full">
            <TextInput
              id={amountId}
              label={sv.amount}
              inputMode="decimal"
              autoComplete="off"
              autoFocus
              placeholder={fmt.money(0)}
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
                if (problem?.field === "amount") setProblem(null);
              }}
              aside={aside}
              error={error("amount")}
            />
          </div>
        </div>
        {adding ? (
          <ChoiceCards<ContributionSource>
            label={f.whereFrom}
            value={source}
            onChange={setSource}
            options={[
              {
                value: "spending",
                title: f.fromSpendingCard,
                body: pastLeft
                  ? f.moreThanLeft(fmt.money(left ?? 0))
                  : left === null
                    ? sv.fromSpendingBody
                    : f.leftGoesDown(fmt.money(left), fmt.money(left - change)),
                disabled: pastLeft,
              },
              { value: "elsewhere", title: f.alreadyHad, body: f.alreadyHadCard },
            ]}
          />
        ) : (
          <ChoiceCards<WithdrawDestination>
            label={sv.whereDoesItGo}
            value={destination}
            onChange={setDestination}
            options={[
              {
                value: "spending",
                title: sv.toSpendingTitle,
                body: left === null ? sv.toSpendingBody : sv.leftGoesUp(fmt.money(left), fmt.money(left + change)),
              },
              { value: "out", title: sv.takeOutTitle, body: sv.takeOutCard },
            ]}
          />
        )}
        <DateAndNote today={today} date={date} setDate={setDate} note={note} setNote={setNote} error={(fld) => (problem?.field === fld ? problem.message : undefined)} />
        <FormError>{problem && !problem.field ? problem.message : null}</FormError>
        <div className="mt-1 pb-4">
          <Button size="bottom" variant="primary" type="submit" disabled={busy || tooMuch || !amount.trim()}>
            {busy ? m.common.saving : label}
          </Button>
        </div>
      </form>
    </BottomSheet>
  );
}

/**
 * Move to another fund (F2's menu): To (the list picker), the amount with what the fund holds beside it,
 * Date and Note. It doesn't touch the budget, so there's no question (FA2's note). Its toast has Undo.
 */
export function FundMoveSheet({
  fund,
  others,
  today,
  onClose,
  onDone,
}: {
  fund: SheetFund;
  others: { id: string; name: string }[];
  today: IsoDate;
  onClose: () => void;
  onDone: (toast: FundToast) => void;
}) {
  const i18n = useI18n();
  const { m, fmt } = i18n;
  const sv = m.saving;
  const amountId = useId();
  const [to, setTo] = useState(others[0]?.id ?? "");
  const [picking, setPicking] = useState(false);
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(today);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem>(null);
  const target = others.find((o) => o.id === to);
  const amountPence = amount.trim() ? fmt.parse(amount) : null;
  const tooMuch = amountPence !== null && amountPence > fund.balancePence;
  const error = (field: string) =>
    field === "amount" && tooMuch ? sv.moreThanHolds(fmt.money(Math.max(0, fund.balancePence))) : problem?.field === field ? problem.message : undefined;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy || tooMuch || !target) return;
    if (amountPence === null) return setProblem({ message: amountRequiredError(i18n, "25.00"), field: "amount" });
    setBusy(true);
    try {
      const result = await moveBetweenFundsAction(fund.id, target.id, { amountPence, date, note });
      if (result.error) return setProblem({ message: result.error, field: result.field });
      onDone({ kind: "moved", undoId: result.undoId ?? "", amountPence, from: fund.name, to: target.name });
    } catch {
      setProblem({ message: sv.failed });
    } finally {
      setBusy(false);
    }
  }

  return (
    <BottomSheet open onClose={onClose} title={sv.moveFrom(fund.name)} dismiss="cancel">
      <form onSubmit={(e) => void submit(e)} noValidate aria-busy={busy || undefined} className="flex flex-col gap-3.5">
        <PickerRow icon="savings" label={sv.to} value={target?.name ?? ""} onOpen={() => setPicking(true)} />
        <div className="flex flex-wrap">
          <div className="basis-full">
            <FieldLabel id={amountId}>{sv.amount}</FieldLabel>
          </div>
          <div className="basis-full">
            <TextInput
              id={amountId}
              label={sv.amount}
              inputMode="decimal"
              autoComplete="off"
              placeholder={fmt.money(0)}
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
                if (problem?.field === "amount") setProblem(null);
              }}
              aside={sv.ofSaved(fmt.money(Math.max(0, fund.balancePence)))}
              error={error("amount")}
            />
          </div>
        </div>
        <DateAndNote today={today} date={date} setDate={setDate} note={note} setNote={setNote} error={(fld) => (problem?.field === fld ? problem.message : undefined)} />
        <p className="text-caption text-muted">{sv.moveNote}</p>
        <FormError>{problem && !problem.field ? problem.message : null}</FormError>
        <div className="mt-1 pb-4">
          <Button size="bottom" variant="primary" type="submit" disabled={busy || tooMuch || !target || !amount.trim()}>
            {busy ? sv.moving : sv.moveMoney}
          </Button>
        </div>
      </form>
      <ListPickerSheet
        title={sv.to}
        open={picking}
        onClose={() => setPicking(false)}
        options={others.map((o) => ({ value: o.id, name: o.name, icon: "savings" as const, tint: "brand" as const }))}
        value={to}
        onChange={setTo}
        pickCloses
      />
    </BottomSheet>
  );
}
