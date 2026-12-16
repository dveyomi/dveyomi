"use client";

import { useI18n } from "@/i18n/client";
import type { BudgetSummary } from "@/lib/calc";
import { Badge, type BadgeTone } from "./Badge";
import type { IconName } from "./Icon";

const tones: Record<BudgetSummary["status"], BadgeTone> = {
  on_track: "positive",
  spending_fast: "warning",
  tight: "warning",
  out_of_budget: "danger",
};

const icons: Record<BudgetSummary["status"], IconName> = {
  on_track: "check",
  spending_fast: "alert",
  tight: "alert",
  out_of_budget: "close",
};

export function StatusBadge({ status }: { status: BudgetSummary["status"] }) {
  const { m } = useI18n();
  return <Badge tone={tones[status]} icon={icons[status]}>{m.ui.status[status]}</Badge>;
}
