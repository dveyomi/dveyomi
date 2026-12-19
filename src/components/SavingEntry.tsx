"use client";

import { useI18n } from "@/i18n/client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, type FormEvent } from "react";
import { addToFundAction } from "@/app/(app)/budget/fundActions";
import { AmountInput, Button, ChoiceChip, DateRow, Icon, Notice, RowGroup, SelectRow, TextField } from "@/components/ui";
import { focusRing } from "@/components/ui/focus";
import type { IsoDate } from "@/lib/calc";
import { amountRequiredError } from "@/lib/validation/common";
import type { ContributionSource } from "@/lib/validation/funds";

type SavingEntryProps = { funds: { id: string; name: string }[]; today: IsoDate; returnTo: string };

/**
 * The Add screen's Saving tab: an amount set aside into one of your funds,
 * from this month's spending money (the default, which lowers Left to spend)
 * or from money you already had (fund-only).
 */
export function SavingEntry({ funds, today, returnTo }: SavingEntryProps) {
  const i18n = useI18n();
  const { m, fmt } = i18n;
  const f = m.expenseForm;
  const router = useRouter();
  const legendId = useId();
  const [amount, setAmount] = useState("");
  const [fundId, setFundId] = useState<string | null>(null);
  const [date, setDate] = useState(today);
  const [note, setNote] = useState("");
  const [source, setSource] = useState<ContributionSource>("spending");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<{ message: string; field?: string } | null>(null);
  const error = (field: string) => (problem?.field === field ? problem.message : null);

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

  const chosen = funds.find((fund) => fund.id === fundId);
  const dateShown = /^\d{4}-\d{2}-\d{2}$/.test(date) ? fmt.dateLabel(date, today) : "";

  return (
    <form onSubmit={(e) => void submit(e)} noValidate className="flex min-h-[calc(100dvh-8rem)] flex-col gap-4 px-4 pt-5 pb-4 md:my-6 md:min-h-0 md:rounded-md md:bg-card md:p-8 md:shadow-float">
      {problem && !problem.field ? (
        <div role="alert">
          <Notice tone="danger">{problem.message}</Notice>
        </div>
      ) : null}
      <AmountInput label={f.amount} size="hero" hint={f.tapToType} value={amount} onChange={setAmount} error={error("amount")} />
      <div className="flex flex-col gap-2">
        <span id={legendId} className="text-caption font-semibold text-muted">
          {f.intoFund}
        </span>
        {funds.length === 0 ? <p className="text-body text-text">{f.noFunds}</p> : null}
        <div className="flex flex-wrap gap-x-2 gap-y-2.5">
          {funds.length > 0 ? (
            <div role="radiogroup" aria-labelledby={legendId} aria-invalid={error("fund") ? true : undefined} className="contents">
              {funds.map((fund) => (
                <ChoiceChip
                  key={fund.id}
                  role="radio"
                  label={fund.name}
                  icon="savings"
                  checked={fundId === fund.id}
                  onClick={() => {
                    setFundId(fund.id);
                    if (problem?.field === "fund") setProblem(null);
                  }}
                />
              ))}
            </div>
          ) : null}
          <Link
            href="/budget?tab=saving"
            className={`relative flex h-9 items-center gap-1.5 rounded-pill border border-border-field bg-card px-3 text-label font-medium text-text after:absolute after:inset-x-0 after:-inset-y-1 after:content-[''] hover:bg-card-raised ${focusRing}`}
          >
            <Icon name="plus" size="sm" />
            {f.newFund}
          </Link>
        </div>
        {error("fund") ? (
          <p role="alert" className="text-caption text-danger-fg">
            {error("fund")}
          </p>
        ) : null}
      </div>
      <DateRow label={f.date} shown={dateShown} value={date} max={today} onChange={setDate} error={error("date")} />
      <RowGroup>
        <SelectRow
          label={f.moneyFrom}
          value={source}
          onChange={(picked) => setSource(picked as ContributionSource)}
          options={[
            { value: "spending", label: f.fromSpending },
            { value: "elsewhere", label: f.alreadyHad },
          ]}
        />
      </RowGroup>
      <TextField label={f.notes} hideLabel placeholder={f.notePlaceholder} value={note} onChange={(e) => setNote(e.target.value)} error={error("note")} autoComplete="off" />
      <p className="rounded-md border border-accent-fg/20 bg-accent-tint px-3.5 py-3 text-label text-accent-tint-ink">
        {chosen ? f.savingHintFor(chosen.name, source === "spending") : f.savingHint(source === "spending")}
      </p>
      <div className="mt-auto pt-2">
        <Button type="submit" variant="primary" size="lg" fullWidth disabled={busy || funds.length === 0}>
          {busy ? m.common.saving : f.setAside}
        </Button>
      </div>
    </form>
  );
}
