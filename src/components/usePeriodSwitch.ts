"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { ExpenseRange, YearMonth } from "@/lib/calc";

export type ShownPeriod = { range: ExpenseRange; month: YearMonth };
export type PeriodSwitch = {
  /** The period the picker names: the one just tapped while it loads, else the one on screen. */
  shown: ShownPeriod;
  /** Its figures are still loading, so the ones on screen belong to the period before. */
  loading: boolean;
  go: (to: ShownPeriod, href: string) => void;
};

/**
 * Moving between budgets and months: the tapped period is named at once, and a second tap steps on from
 * it, while its figures load. If the load is dropped, the period on screen is named again.
 */
export function usePeriodSwitch(onScreen: ShownPeriod): PeriodSwitch {
  const router = useRouter();
  const [loading, startLoading] = useTransition();
  const [target, setTarget] = useState(onScreen);
  return {
    shown: loading ? target : onScreen,
    loading,
    go(to, href) {
      setTarget(to);
      startLoading(() => router.push(href));
    },
  };
}
