import { admin, queryAsPostgres } from "./testClients";

/** Every public table that holds a user's rows (has a user_id column), from the catalog, sorted. */
export function userTablesInSchema(): string[] {
  return queryAsPostgres<{ table_name: string }>(
    `select c.table_name from information_schema.columns c
       join information_schema.tables t using (table_schema, table_name)
      where c.table_schema = 'public' and c.column_name = 'user_id' and t.table_type = 'BASE TABLE'
      order by c.table_name`,
  ).map((r) => r.table_name);
}

type Row = Record<string, unknown>;

async function insert(table: string, rows: Row | Row[]): Promise<{ id: string }[]> {
  const { data, error } = await admin.from(table).insert(rows as never).select();
  if (error) throw new Error(`seeding ${table} failed: ${error.message}`);
  return data as { id: string }[];
}

/**
 * Gives `userId` at least one row in every user table (as the service role,
 * so no grant gets in the way): December paid on the 20th, a November budget with allocations, a fund
 * with a movement, a savings prompt and a leftover decision, a trip with an
 * answered leftover and cash, an undoable fund addition, an
 * expense added to it by hand and one taken out of it (manual overrides), a
 * recurring rule with a price and an occurrence, an import with an imported
 * expense, a dismissed detection, a carry adjustment from the fund, a bug report, and a cash withdrawal with a cash expense. `extraTransactions` adds that many more
 * plain expenses.
 */
export async function seedEveryTable(userId: string, extraTransactions = 0): Promise<void> {
  const user_id = userId;
  const [cat] = await insert("categories", { user_id, name: "Groceries", kind: "need" });
  await insert("payday_overrides", { user_id, month: 12, day: 20 });
  const [period] = await insert("budget_periods", {
    user_id,
    start_date: "2026-11-01",
    end_date: "2026-11-30",
    income_pence: 300000,
    savings_pence: 50000,
  });
  await insert("allocations", { user_id, period_id: period.id, category_id: cat.id, amount_pence: 40000 });
  const [fund] = await insert("funds", { user_id, name: "Holiday" });
  await insert("fund_movements", { user_id, fund_id: fund.id, date: "2026-11-02", kind: "contribution", amount_pence: 5000 });
  await insert("savings_prompts", { user_id, period_id: period.id, status: "waiting" });
  await insert("leftover_movements", {
    user_id,
    period_id: period.id,
    destination: "fund",
    fund_id: fund.id,
    amount_pence: 1000,
  });
  const [trip] = await insert("trips", { user_id, name: "Lisbon", place: "Lisbon", start_date: "2026-11-10", end_date: "2026-11-14" });
  await insert("trip_costs", { user_id, trip_id: trip.id, name: "Flights", planned_pence: 20000 });
  await insert("trip_stops", { user_id, trip_id: trip.id, place: "Porto", start_date: "2026-11-12", end_date: "2026-11-14" });
  // The trip's leftover went to the fund, and its cash was kept (0040).
  const [move] = await insert("fund_movements", { user_id, fund_id: fund.id, date: "2026-11-15", kind: "contribution", amount_pence: 1500 });
  await insert("trip_leftovers", { user_id, trip_id: trip.id, amount_pence: 1500, fund_id: fund.id, withdrawal_id: move.id, contribution_id: move.id });
  await insert("trip_cash_answers", { user_id, trip_id: trip.id, currency: "EUR", answer: "kept", local_amount: 1000, home_amount: 870 });
  await insert("fund_additions", { user_id, fund_id: fund.id, movement_id: move.id, amount_pence: 1500 });
  // Undo on a fund's toast (0041).
  await insert("fund_undos", { user_id, kind: "withdrawal", movement_ids: [move.id], period_id: period.id, amount_pence: 1500 });
  await insert("debts", { user_id, name: "Credit card", owed_pence: 50000 });
  const [rule] = await insert("recurring_rules", {
    user_id,
    name: "Rent",
    category_id: cat.id,
    frequency: "monthly",
    anchor_date: "2026-11-01",
  });
  await insert("recurring_prices", { user_id, rule_id: rule.id, effective_from: "2026-11-01", amount_pence: 90000 });
  const [batch] = await insert("import_batches", { user_id, filename: "bank.csv" });
  await insert("recurring_dismissals", { user_id, name_key: "netflix" });
  await insert("carry_adjustments", { user_id, period_id: period.id, fund_id: fund.id, amount_pence: 2000, reason: "from_fund" });
  await insert("category_moves", { user_id, period_id: period.id, category_id: cat.id, parts: [{ category_id: cat.id, amount_pence: 500 }] });
  await insert("feedback", { user_id, kind: "bug", message: "The calendar skips a day.", context: { from: "/expenses" } });

  const txn = (over: Record<string, unknown>) => ({
    user_id,
    name: "Tesco",
    amount_pence: 1250,
    date: "2026-11-05",
    category_id: cat.id,
    // A bulk insert sends every row the same columns, so spell out the defaults.
    source: "manual",
    trip_override: false,
    trip_id: null,
    recurring_rule_id: null,
    import_batch_id: null,
    fund_id: null,
    ...over,
  });
  await insert("transactions", [
    txn({ name: "Airport taxi", date: "2026-11-09", trip_override: true, trip_id: trip.id }), // added to the trip by hand
    txn({ name: "Groceries at home", date: "2026-11-12", trip_override: true, trip_id: null }), // taken out of it
    txn({ name: "Rent", amount_pence: 90000, date: "2026-11-01", recurring_rule_id: rule.id }),
    txn({ name: "Pret", amount_pence: 499, source: "csv", import_batch_id: batch.id }),
    txn({ name: "Train", fund_id: fund.id }),
  ]);
  // A cash withdrawal and a cash expense priced from it.
  const [withdrawal] = await insert("cash_withdrawals", {
    user_id: userId,
    date: "2026-11-10",
    currency: "EUR",
    local_amount: 10000,
    home_amount: 8600,
  });
  const [cashTxn] = await insert(
    "transactions",
    txn({ name: "Pastéis", amount_pence: 430, paid_with: "cash", cash_currency: "EUR", cash_amount: 500 }),
  );
  await insert("cash_spends", {
    user_id: userId,
    transaction_id: cashTxn.id,
    withdrawal_id: withdrawal.id,
    local_amount: 500,
    home_amount: 430,
  });
  for (let done = 0; done < extraTransactions; done += 500) {
    const n = Math.min(500, extraTransactions - done);
    await insert(
      "transactions",
      Array.from({ length: n }, (_, i) => txn({ name: `Coffee ${done + i + 1}`, amount_pence: 300 })),
    );
  }
}

/** How many rows `userId` has in `table`, counted as the service role. */
export async function countRows(table: string, userId: string): Promise<number> {
  const { count, error } = await admin.from(table).select("user_id", { count: "exact", head: true }).eq("user_id", userId);
  if (error) throw new Error(`counting ${table} failed: ${error.message}`);
  return count ?? 0;
}
