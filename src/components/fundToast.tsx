"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { undoAddToFundAction, undoFundChangeAction } from "@/app/(app)/budget/fundActions";
import { Toast } from "@/components/ds";
import { useI18n } from "@/i18n/client";

/**
 * The one toast for money moved in or out of a fund (R131, R132), each with Undo: Add money (FA1, undone
 * by `undo_add_money_to_fund`), Withdraw (FA2), Move to another fund and Move to funds (F6), undone by
 * `undo_fund_change`.
 */
export type FundToast =
  | { kind: "added"; id: string; amountPence: number; name: string; fromSpending: boolean }
  | { kind: "withdrawn"; undoId: string; amountPence: number; name: string; toSpending: boolean }
  | { kind: "moved"; undoId: string; amountPence: number; from: string; to: string }
  | { kind: "split"; undoId: string; amountPence: number; names: string[] };

/** F6 lands on Saving with its toast (kept for that one visit, like budgetToast.ts). */
export const SAVING_TOAST = "pocket:saving-toast";

export function keepSavingToast(toast: FundToast): void {
  try {
    window.sessionStorage.setItem(SAVING_TOAST, JSON.stringify(toast));
  } catch {
    // No toast without storage; the funds already show what moved.
  }
}

/** The kept toast, once: it is removed as it is read. Anything that isn't a Move to funds toast is dropped. */
export function takeSavingToast(): FundToast | null {
  try {
    const raw = window.sessionStorage.getItem(SAVING_TOAST);
    window.sessionStorage.removeItem(SAVING_TOAST);
    const t = JSON.parse(raw ?? "null") as Partial<Extract<FundToast, { kind: "split" }>> | null;
    if (
      t?.kind !== "split" ||
      typeof t.undoId !== "string" ||
      !Number.isSafeInteger(t.amountPence) ||
      !Array.isArray(t.names) ||
      !t.names.every((n) => typeof n === "string")
    )
      return null;
    return t as FundToast;
  } catch {
    return null;
  }
}

/**
 * Shows one fund toast at a time (each a new one, by its key) and runs its Undo. Undo closes the toast at
 * once, so a failed Undo is said on the screen (`problem`, R131).
 */
export function useFundToast() {
  const { m, fmt } = useI18n();
  const sv = m.saving;
  const router = useRouter();
  const [toast, setToast] = useState<(FundToast & { key: number }) | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  function show(next: FundToast) {
    setProblem(null);
    setToast({ ...next, key: Date.now() });
  }

  async function undo(t: FundToast) {
    try {
      const result = t.kind === "added" ? await undoAddToFundAction(t.id) : await undoFundChangeAction(t.undoId);
      if (result.error) setProblem(result.error);
    } catch {
      setProblem(sv.failed);
    }
    router.refresh();
  }

  function words(t: FundToast): { message: string; subline?: string } {
    const amount = fmt.money(t.amountPence);
    switch (t.kind) {
      case "added":
        return { message: t.fromSpending ? sv.addedFromSpending(amount, t.name) : sv.addedAmount(amount, t.name) };
      case "withdrawn":
        return { message: t.toSpending ? sv.addedToSpending(amount, t.name) : sv.takenOutOf(amount, t.name) };
      case "moved":
        return { message: sv.movedBetween(amount, t.from, t.to) };
      case "split":
        return { message: sv.movedIntoFunds(amount), subline: t.names.join(", ") };
    }
  }

  const element = toast ? (
    <Toast
      key={toast.key}
      {...words(toast)}
      onUndo={() => void undo(toast)}
      onClose={() => setToast((current) => (current?.key === toast.key ? null : current))}
    />
  ) : null;

  return { show, element, problem };
}
