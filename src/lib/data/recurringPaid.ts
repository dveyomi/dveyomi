import type { IsoDate } from "@/lib/calc";
import type { Db } from "./types";

/** A recurring payment already added as an expense this budget. */
export type PaidItem = { ruleId: string; name: string; categoryId: string; date: IsoDate; pence: number };

/** The recurring payments added as expenses from `from` to `to`, newest first. */
export async function loadPaid(supabase: Db, from: IsoDate, to: IsoDate): Promise<PaidItem[]> {
  const { data, error } = await supabase
    .from("transactions")
    .select("recurring_rule_id, name, category_id, date, amount_pence")
    .not("recurring_rule_id", "is", null)
    .gte("date", from)
    .lte("date", to)
    .order("date", { ascending: false });
  if (error) throw error;
  return data.map((t) => ({ ruleId: t.recurring_rule_id as string, name: t.name, categoryId: t.category_id, date: t.date, pence: t.amount_pence }));
}
