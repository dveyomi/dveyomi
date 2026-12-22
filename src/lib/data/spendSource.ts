import type { SpendSource } from "@/lib/calc";
import type { Db } from "./types";

/**
 * Reads where each expense's money came from (R135): the budget, a trip's own money (named by its trip),
 * or a savings fund (named by the fund). Shared by Expenses and a trip's page, so both say it the same way.
 */
export async function spendSourceReader(supabase: Db): Promise<(fundId: string | null, fund: { name: string; kind: string } | null) => SpendSource> {
  const { data, error } = await supabase.from("trips").select("name, fund_id").not("fund_id", "is", null);
  if (error) throw error;
  const tripByFund = new Map(data.map((t) => [t.fund_id as string, t.name]));
  return (fundId, fund) =>
    fundId === null
      ? { kind: "budget" }
      : tripByFund.has(fundId)
        ? { kind: "trip", fundId, name: tripByFund.get(fundId)! }
        : { kind: fund?.kind === "trip" ? "trip" : "fund", fundId, name: fund?.name ?? "" };
}
