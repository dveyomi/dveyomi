"use client";

import { useI18n } from "@/i18n/client";
import { useRouter } from "next/navigation";
import { useId, useState, type FormEvent } from "react";
import { addToFundAction } from "@/app/(app)/budget/fundActions";
import { AmountHero, Button, CategoryPill, ChoiceCards, DatePickerSheet, FieldError, FormError, PickerRow, TextInput, Tip } from "@/components/ds";
import type { IsoDate } from "@/lib/calc";
import { CURRENCIES } from "@/lib/locale";
import { amountRequiredError } from "@/lib/validation/common";
import { MAX_NOTES_LENGTH } from "@/lib/validation/expense";
import type { ContributionSource } from "@/lib/validation/funds";

type TripPot = { id: string; name: string; flag: string | null; startDate: IsoDate; fundId: string | null };
type SavingEntryProps = {
  funds: { id: string; name: string }[];
  trips?: TripPot[];
  today: IsoDate;
  returnTo: string;
  /** This budget's Left to spend, for "Left to spend goes down: £A → £B" (C10s); null with no budget. */
  leftToSpendPence?: number | null;
  /** The fund picked first: a trip's pot when its Set aside opens this (C10b). */
  initialFundId?: string;
};

/**
 * The Add screen's Saving tab (C10, C10b, C10s): the amount ("into <fund>" under it), "Into which fund?"
 * pills (the first picked) with New fund, "Or towards a trip" for a trip's pot before it starts, the Date
 * and a Note. With no amount yet, a tip says what it does and that the next step is where it's from; with
 * one, "Where is it from?" asks: this month's spending money (the default, Left to spend goes down) or
 * money you already had (only the fund changes), as add_to_fund (0021) records it. It can't take more than
 * is left: past that, the spending card says so and Money I already had is picked. Then "Set aside £X".
 * No Repeat: there are no recurring contributions. A trip's own pot is never listed as a fund.
 */
export function SavingEntry({ funds, trips = [], today, returnTo, leftToSpendPence = null, initialFundId }: SavingEntryProps) {
  const i18n = useI18n();
  const { m, fmt, currency } = i18n;
  const f = m.expenseForm;
  const router = useRouter();
  const fundsId = useId();
  const tripsId = useId();
  const tripFunds = new Set(trips.map((t) => t.fundId).filter(Boolean));
  const plain = funds.filter((x) => !tripFunds.has(x.id));
  const ahead = trips.filter((t) => t.fundId && t.startDate > today && funds.some((x) => x.id === t.fundId));
  const [amount, setAmount] = useState("");
  const [fundId, setFundId] = useState<string | null>(initialFundId && funds.some((x) => x.id === initialFundId) ? initialFundId : (plain[0]?.id ?? null));
  const [date, setDate] = useState(today);
  const [note, setNote] = useState("");
  const [picking, setPicking] = useState<"date" | null>(null);
  const [picked, setPicked] = useState<ContributionSource | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<{ message: string; field?: string } | null>(null);
  const error = (field: string) => (problem?.field === field ? problem.message : undefined);

  const amountPence = amount.trim() ? fmt.parse(amount) : null;
  const pastLeft = amountPence !== null && leftToSpendPence !== null && amountPence > leftToSpendPence;
  // Spending money is the default; past Left to spend, only money you already had can pay for it.
  const source: ContributionSource = pastLeft ? "elsewhere" : (picked ?? "spending");

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!fundId) return setProblem({ message: f.chooseFund, field: "fund" });
    if (amountPence === null) return setProblem({ message: amountRequiredError(i18n, "25.00"), field: "amount" });
    setBusy(true);
    try {
      const result = await addToFundAction(fundId, { amountPence, date, note, source });
      if (result.error) return setProblem({ message: result.error, field: result.field });
      router.push(returnTo);
    } catch {
      setProblem({ message: m.saving.failed });
    } finally {
      setBusy(false);
    }
  }

  function pick(id: string) {
    setFundId(id);
    if (problem?.field === "fund") setProblem(null);
  }

  const chosen = funds.find((x) => x.id === fundId);
  const chosenTrip = ahead.find((t) => t.fundId === fundId);
  const into = chosenTrip ? f.intoTrip(chosenTrip.name) : chosen ? f.into(chosen.name) : null;
  const hint = chosenTrip ? f.savingNextTrip(chosenTrip.name) : chosen ? f.savingNextFor(chosen.name) : f.savingNext;

  return (
    <form onSubmit={(e) => void submit(e)} noValidate aria-busy={busy || undefined} className="flex flex-1 flex-col gap-4">
      <AmountHero
        label={f.amount}
        size="form"
        value={amount}
        placeholder={`${CURRENCIES[currency].symbol}0`}
        onChange={(text) => {
          setAmount(text);
          if (problem?.field === "amount") setProblem(null);
        }}
        caption={amountPence !== null && into ? into : amount.trim() ? f.tapToChange : f.tapToType}
        error={error("amount")}
      />
      <div className="flex flex-col gap-2">
        <span id={fundsId} className="text-label font-semibold text-muted">
          {f.intoFund}
        </span>
        {funds.length === 0 ? <p className="text-row text-text">{f.noFunds}</p> : null}
        <div className="flex flex-wrap gap-2">
          <div role="group" aria-labelledby={fundsId} className="contents">
            {plain.map((x) => (
              <CategoryPill key={x.id} name={x.name} icon="savings" colour="brand" selected={fundId === x.id} onClick={() => pick(x.id)} />
            ))}
          </div>
          <CategoryPill name={f.newFund} icon="plus" colour="brand" href="/budget/funds/new" />
        </div>
        <FieldError announce>{error("fund")}</FieldError>
      </div>
      {ahead.length > 0 ? (
        <div className="flex flex-col gap-2">
          <span id={tripsId} className="text-label font-semibold text-muted">
            {f.towardsTrip}
          </span>
          <div role="group" aria-labelledby={tripsId} className="flex flex-wrap gap-2">
            {ahead.map((t) => (
              <CategoryPill key={t.id} name={t.name} flag={t.flag ?? undefined} icon="plane" colour="brand" selected={fundId === t.fundId} onClick={() => pick(t.fundId!)} />
            ))}
          </div>
        </div>
      ) : null}
      <div className="flex flex-col gap-1.5">
        <PickerRow icon="calendar" label={f.date} value={fmt.dateLabel(date, today)} onOpen={() => setPicking("date")} />
        <FieldError announce>{error("date")}</FieldError>
      </div>
      <TextInput
        label={f.notePlaceholder}
        placeholder={f.notePlaceholder}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        error={error("note")}
        maxLength={MAX_NOTES_LENGTH}
        autoComplete="off"
      />
      {amountPence === null ? (
        <Tip tone="info">{hint}</Tip>
      ) : (
        <ChoiceCards<ContributionSource>
          label={f.whereFrom}
          value={source}
          onChange={setPicked}
          options={[
            {
              value: "spending",
              title: f.fromSpendingCard,
              body: pastLeft
                ? f.moreThanLeft(fmt.money(leftToSpendPence ?? 0))
                : leftToSpendPence === null
                  ? m.saving.fromSpendingBody
                  : f.leftGoesDown(fmt.money(leftToSpendPence), fmt.money(leftToSpendPence - amountPence)),
              disabled: pastLeft,
            },
            { value: "elsewhere", title: f.alreadyHad, body: f.alreadyHadCard },
          ]}
        />
      )}
      <FormError>{problem && !problem.field ? problem.message : null}</FormError>
      <div className="sticky bottom-0 mt-auto bg-bg pt-4 pb-4">
        <Button size="bottom" variant="primary" type="submit" disabled={busy || funds.length === 0 || !amount.trim()}>
          {busy ? m.common.saving : amountPence !== null ? f.setAsideAmount(fmt.money(amountPence)) : f.setAside}
        </Button>
      </div>
      <DatePickerSheet title={f.date} open={picking === "date"} onClose={() => setPicking(null)} today={today} value={date} max={today} onChange={setDate} />
    </form>
  );
}
