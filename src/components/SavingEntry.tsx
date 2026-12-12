"use client";

import { useI18n } from "@/i18n/client";
import { useRouter } from "next/navigation";
import { useId, useState, type FormEvent } from "react";
import { addFundMovementAction } from "@/app/(app)/budget/fundActions";
import { AmountInput, Button, ButtonLink, Icon, Notice, TextField } from "@/components/ui";
import { focusRing } from "@/components/ui/focus";
import type { IsoDate } from "@/lib/calc";
import { amountRequiredError } from "@/lib/validation/common";

type SavingEntryProps = { funds: { id: string; name: string }[]; today: IsoDate; returnTo: string };

/** The Add screen's Saving tab: an amount set aside into one of your funds. Fund-only, so the budget is untouched. */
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
      const result = await addFundMovementAction(fundId, { kind: "contribution", amountPence, date, note });
      if (result.error) return setProblem({ message: result.error, field: result.field });
      router.push(returnTo);
    } catch {
      setProblem({ message: m.saving.failed });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={(e) => void submit(e)} noValidate className="flex flex-col gap-6 px-4 py-4 md:my-6 md:rounded-md md:bg-card md:p-8 md:shadow-float">
      {problem && !problem.field ? (
        <div role="alert">
          <Notice tone="danger">{problem.message}</Notice>
        </div>
      ) : null}
      <AmountInput label={f.amount} size="lg" value={amount} onChange={setAmount} error={error("amount")} />
      <div className="flex flex-col gap-2">
        <span id={legendId} className="text-caption font-semibold text-muted">
          {f.intoFund}
        </span>
        {funds.length === 0 ? (
          <div className="flex flex-col items-start gap-3 rounded-md bg-card-raised p-4">
            <p className="text-body text-text">{f.noFunds}</p>
          </div>
        ) : (
          <div role="radiogroup" aria-labelledby={legendId} aria-invalid={error("fund") ? true : undefined} className="flex flex-col divide-y divide-border rounded-md bg-card">
            {funds.map((fund) => (
              <button
                key={fund.id}
                type="button"
                role="radio"
                aria-checked={fundId === fund.id}
                onClick={() => {
                  setFundId(fund.id);
                  if (problem?.field === "fund") setProblem(null);
                }}
                className={`flex min-h-12 items-center justify-between gap-3 px-3 text-left text-body text-text hover:bg-card-raised ${focusRing}`}
              >
                <span className="flex items-center gap-2">
                  <Icon name="savings" size="sm" />
                  {fund.name}
                </span>
                {fundId === fund.id ? (
                  <span className="text-accent-fg">
                    <Icon name="check" />
                  </span>
                ) : null}
              </button>
            ))}
          </div>
        )}
        {error("fund") ? (
          <p role="alert" className="text-caption text-danger-fg">
            {error("fund")}
          </p>
        ) : null}
        <div>
          <ButtonLink href="/budget?tab=saving" variant="ghost" icon="plus">
            {f.newFund}
          </ButtonLink>
        </div>
      </div>
      <TextField label={f.date} type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} error={error("date")} required />
      <TextField label={f.notes} value={note} onChange={(e) => setNote(e.target.value)} error={error("note")} autoComplete="off" />
      <p className="text-caption text-muted">{f.savingHint}</p>
      <Button type="submit" variant="primary" fullWidth disabled={busy || funds.length === 0}>
        {busy ? m.common.saving : f.setAside}
      </Button>
    </form>
  );
}
