"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { undoDeleteExpenseAction } from "@/app/(app)/expenses/actions";
import { FormError, markAdded, Toast } from "@/components/ds";
import { useI18n } from "@/i18n/client";
import type { IsoDate } from "@/lib/calc";
import { takeExpenseToast, type DeletedToast } from "./expenseToast";

let toastIds = 0;

/**
 * The toast an expense's own screen left for this one (B1d): "Deleted · Waitrose £12.50 / Thu 10 Dec ·
 * Grocery" with Undo, taken once from sessionStorage. Undo closes the toast at once, so one that can't put
 * the expense back is said here, on the screen (R131). Placed where that line should show.
 */
export function KeptExpenseToast({ today }: { today: IsoDate }) {
  const { m, fmt } = useI18n();
  const router = useRouter();
  const [toast, setToast] = useState<(DeletedToast & { id: number }) | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [, start] = useTransition();

  useEffect(() => {
    const kept = takeExpenseToast();
    // Reading the kept toast once: it belongs to this visit.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (kept) setToast({ ...kept, id: ++toastIds });
  }, []);

  function undo(t: DeletedToast) {
    setProblem(null);
    start(async () => {
      const result = await undoDeleteExpenseAction(t.deleted);
      if (result.error) setProblem(result.error);
      if (result.id) markAdded([result.id]);
      router.refresh();
    });
  }

  return (
    <>
      <FormError>{problem}</FormError>
      {toast ? (
        <Toast
          key={toast.id}
          message={m.overview.deletedToast(toast.name, fmt.money(toast.amountPence))}
          subline={[fmt.dateLabel(toast.date, today), toast.categoryName].filter(Boolean).join(" · ")}
          onUndo={() => undo(toast)}
          onClose={() => setToast((t) => (t?.id === toast.id ? null : t))}
        />
      ) : null}
    </>
  );
}
