"use client";

import { useState, type FormEvent } from "react";
import { adjustDebtAction, deleteDebtAction } from "@/app/(app)/budget/debtActions";
import { BottomSheet, Button, FormError, PopoverMenu, TextInput, iconNames, type IconName } from "@/components/ds";
import { useI18n } from "@/i18n/client";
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

export type DebtSheet = "adjust" | "delete";

/** G2: a debt's ⋯: Log a payment, Adjust balance, Edit, then Delete debt in red after a divider. */
export function DebtMenu({ debt, debtCategoryId, returnTo, onOpen, look = "bare" }: { debt: DebtView; debtCategoryId: string | null; returnTo: string; onOpen: (sheet: DebtSheet) => void; look?: "bare" | "filled" }) {
  const { m } = useI18n();
  const d = m.debts;
  return (
    <PopoverMenu
      label={d.moreFor(debt.name)}
      // No name at the top: G1, G2 and G6 draw none (only a category's menu has one, D2).
      look={look}
      items={[
        { label: d.logPayment, icon: "pound", href: logPaymentHref(debt.id, debtCategoryId, returnTo) },
        { label: d.adjustBalance, icon: "sliders", onSelect: () => onOpen("adjust") },
        { label: d.edit, icon: "edit", href: `/budget/debts/${debt.id}/edit` },
        { label: d.deleteConfirm, icon: "trash", tone: "danger", onSelect: () => onOpen("delete") },
      ]}
    />
  );
}

/** Adjust balance: sets what is left to pay now; payments stay as they are. */
export function AdjustDebtSheet({ debt, onClose, onDone }: { debt: DebtView; onClose: () => void; onDone: (message: string) => void }) {
  const i18n = useI18n();
  const { fmt, m } = i18n;
  const [amount, setAmount] = useState(fmt.money(debt.leftPence));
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
    <BottomSheet open onClose={onClose} title={m.debts.adjustBalance} description={m.debts.adjustBody} dismiss="cancel">
      <form onSubmit={(e) => void submit(e)} noValidate className="flex flex-col gap-4 pb-4">
        <TextInput label={m.debts.leftNow} inputMode="decimal" autoComplete="off" autoFocus value={amount} onChange={(e) => setAmount(e.target.value)} error={error ?? undefined} />
        <Button type="submit" size="bottom" variant="primary" disabled={busy}>
          {busy ? m.common.saving : m.debts.saveBalance}
        </Button>
      </form>
    </BottomSheet>
  );
}

/** Delete debt asks first: its payments stay as expenses. */
export function DeleteDebtSheet({ debt, onClose, onDone }: { debt: DebtView; onClose: () => void; onDone: (message: string) => void }) {
  const { m } = useI18n();
  const d = m.debts;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    setBusy(true);
    try {
      const result = await deleteDebtAction(debt.id);
      if (result.error) return setError(result.error);
      onDone(d.deleted);
    } catch {
      setError(m.checks.failed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <BottomSheet open role="alertdialog" title={d.deleteTitle(debt.name)} description={d.deleteBody} onClose={onClose} dismiss="none">
      {error ? <FormError>{error}</FormError> : null}
      <div className="flex flex-col gap-2 pb-4">
        <Button size="bottom" variant="danger" disabled={busy} onClick={() => void remove()}>
          {d.deleteConfirm}
        </Button>
        <Button size="bottom" variant="tonal" onClick={onClose}>
          {d.keep}
        </Button>
      </div>
    </BottomSheet>
  );
}
