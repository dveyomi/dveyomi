"use client";

import { useI18n } from "@/i18n/client";
import { useState, type FormEvent } from "react";
import { adjustDebtAction } from "@/app/(app)/budget/debtActions";
import { AmountInput, BottomSheet, Button, iconNames, type IconName } from "@/components/ui";
import type { DebtView } from "@/lib/data/debts";
import { amountRequiredError } from "@/lib/validation/common";
import { suggestIcon } from "./categoryIcon";

/** A debt's icon: the one picked, else one from its name, else coins in a hand. */
export function debtIcon(debt: { icon: string | null; name: string }): IconName {
  return iconNames.find((n) => n === debt.icon) ?? suggestIcon(debt.name) ?? "hand-coins";
}

/** Log a payment: a new expense in the Debts category with this debt picked, back to `returnTo` after. */
export function logPaymentHref(debtId: string, debtCategoryId: string | null, returnTo: string): string {
  const params = new URLSearchParams();
  if (debtCategoryId) params.set("category", debtCategoryId);
  params.set("debt", debtId);
  params.set("returnTo", returnTo);
  return `/expenses/new?${params.toString()}`;
}

/** Adjust balance (board 14b): sets what is left to pay now; payments stay as they are. */
export function AdjustDebtSheet({ debt, onClose, onDone }: { debt: DebtView; onClose: () => void; onDone: (message: string) => void }) {
  const i18n = useI18n();
  const { fmt, m } = i18n;
  const [amount, setAmount] = useState(fmt.inputText(debt.leftPence));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    const left = amount.trim() === "" ? null : fmt.parseOptional(amount);
    if (left === null) return setError(amountRequiredError(i18n, "250.00"));
    setBusy(true);
    try {
      const result = await adjustDebtAction(debt.id, left);
      if (result.error) return setError(result.error);
      onDone(m.debts.adjusted);
    } catch {
      setError(m.checks.failed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <BottomSheet open onClose={onClose} title={m.debts.adjustBalance} dismiss="cancel">
      <form onSubmit={(e) => void submit(e)} noValidate className="flex flex-col gap-4">
        <p className="text-body text-muted">{m.debts.adjustBody}</p>
        <AmountInput label={m.debts.leftNow} value={amount} onChange={setAmount} allowZero error={error} autoFocus required />
        <Button type="submit" variant="primary" size="lg" fullWidth disabled={busy}>
          {busy ? m.common.saving : m.debts.saveBalance}
        </Button>
      </form>
    </BottomSheet>
  );
}
