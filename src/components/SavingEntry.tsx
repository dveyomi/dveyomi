"use client";

import { useI18n } from "@/i18n/client";
import { useRouter } from "next/navigation";
import { useId, useState, type FormEvent } from "react";
import { addToFundAction } from "@/app/(app)/budget/fundActions";
import { AmountHero, Button, CategoryPill, DatePickerSheet, FieldError, FormError, ListPickerSheet, PickerRow, TextInput, Tip } from "@/components/ds";
import type { IsoDate } from "@/lib/calc";
import { CURRENCIES } from "@/lib/locale";
import { amountRequiredError } from "@/lib/validation/common";
import { MAX_NOTES_LENGTH } from "@/lib/validation/expense";
import type { ContributionSource } from "@/lib/validation/funds";

type TripPot = { id: string; name: string; flag: string | null; startDate: IsoDate; fundId: string | null };
type SavingEntryProps = { funds: { id: string; name: string }[]; trips?: TripPot[]; today: IsoDate; returnTo: string };

/**
 * The Add screen's Saving tab (C10): the amount, "Into which fund?" pills (the first picked) with New fund,
 * "Or towards a trip" for a trip's pot before it starts, the Date, Money from, a Note, what it does, then
 * Set aside. The money comes from this month's spending money (the default, which lowers Left to spend)
 * or from money you already had (fund-only), as the live app's add_to_fund (0021) records it. Money from
 * is a picker row until C10s's "Where is it from?" cards land (Task 10b). A trip's own pot is never
 * listed as a fund.
 */
export function SavingEntry({ funds, trips = [], today, returnTo }: SavingEntryProps) {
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
  const [fundId, setFundId] = useState<string | null>(plain[0]?.id ?? null);
  const [date, setDate] = useState(today);
  const [note, setNote] = useState("");
  const [picking, setPicking] = useState<"date" | "source" | null>(null);
  const [source, setSource] = useState<ContributionSource>("spending");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<{ message: string; field?: string } | null>(null);
  const error = (field: string) => (problem?.field === field ? problem.message : undefined);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!fundId) return setProblem({ message: f.chooseFund, field: "fund" });
    const amountPence = fmt.parse(amount);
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
        caption={amount.trim() ? f.tapToChange : f.tapToType}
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
      <PickerRow icon="wallet" label={f.moneyFrom} value={source === "spending" ? f.fromSpending : f.alreadyHad} onOpen={() => setPicking("source")} />
      <TextInput
        label={f.notePlaceholder}
        placeholder={f.notePlaceholder}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        error={error("note")}
        maxLength={MAX_NOTES_LENGTH}
        autoComplete="off"
      />
      <Tip tone="info">{chosen ? f.savingHintFor(chosen.name, source === "spending") : f.savingHint(source === "spending")}</Tip>
      <FormError>{problem && !problem.field ? problem.message : null}</FormError>
      <div className="sticky bottom-0 mt-auto bg-bg pt-4 pb-4">
        <Button size="bottom" variant="primary" type="submit" disabled={busy || funds.length === 0 || !amount.trim()}>
          {busy ? m.common.saving : f.setAside}
        </Button>
      </div>
      <DatePickerSheet title={f.date} open={picking === "date"} onClose={() => setPicking(null)} today={today} value={date} max={today} onChange={setDate} />
      <ListPickerSheet<ContributionSource>
        title={f.moneyFrom}
        open={picking === "source"}
        onClose={() => setPicking(null)}
        options={[
          { value: "spending", name: m.saving.fromSpendingTitle, detail: m.saving.fromSpendingBody },
          { value: "elsewhere", name: m.saving.alreadyHadTitle, detail: m.saving.alreadyHadBody },
        ]}
        value={source}
        onChange={setSource}
      />
    </form>
  );
}
