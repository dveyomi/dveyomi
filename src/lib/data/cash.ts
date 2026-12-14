import type { CashSource, IsoDate } from "@/lib/calc";
import { isId } from "@/lib/validation/budgetEdit";
import { allRows } from "./paging";
import { MissingReferenceError } from "./transactions";
import type { Db } from "./types";

/**
 * Cash pots (spec 2026-12-11): withdrawals in a local currency, and cash
 * expenses priced from them by the database (migration 0016). Amounts are
 * hundredths: local in the withdrawal's currency, home in the user's.
 */

export type CashWithdrawal = CashSource & {
  currency: string;
  note: string | null;
  /** Paid from this fund (a trip's money), or null for the monthly budget. */
  fundId: string | null;
  /** Some of its cash is spent or written off, so only the note can change. */
  used: boolean;
};

export type CashSpend = { id: string; name: string; date: IsoDate; local: number; home: number };

/** One currency's cash. `leftHome` is what the cash left cost. */
export type CashPot = {
  currency: string;
  leftLocal: number;
  leftHome: number;
  /** Newest first. */
  withdrawals: CashWithdrawal[];
  /** The pot's cash expenses, newest first. */
  spends: CashSpend[];
};

export type CashView = {
  /** Ordered by their latest withdrawal, newest first. */
  pots: CashPot[];
};

export type WithdrawalInput = {
  date: IsoDate;
  currency: string;
  localAmount: number;
  homeAmount: number;
  note?: string;
  /** Paid from this fund (a trip's money) rather than the monthly budget; undefined leaves it as it is. */
  fundId?: string | null;
};

/** A cash expense needs more cash than the pot holds. */
export class NotEnoughCashError extends Error {
  constructor(
    readonly left: number,
    readonly currency: string,
  ) {
    super(`Not enough cash: ${left} hundredths of ${currency} left.`);
    this.name = "NotEnoughCashError";
  }
}

/** Some of this withdrawal's cash is spent, so its amounts, date and currency stay as they are. */
export class WithdrawalUsedError extends Error {
  constructor() {
    super("Some of this cash is already spent, so only the note can change.");
    this.name = "WithdrawalUsedError";
  }
}

/** The withdrawal isn't one of the user's (or has been deleted). */
export class WithdrawalNotFoundError extends Error {
  constructor() {
    super("This cash withdrawal no longer exists.");
    this.name = "WithdrawalNotFoundError";
  }
}

/** There is no cash left in that currency to close. */
export class NoCashLeftError extends Error {
  constructor() {
    super("There's no cash left in that currency.");
    this.name = "NoCashLeftError";
  }
}

type WithdrawalRow = {
  id: string;
  date: string;
  created_at: string;
  currency: string;
  local_amount: number;
  home_amount: number;
  written_off: number;
  note: string | null;
  fund_id: string | null;
};
type SpendRow = {
  withdrawal_id: string;
  transaction_id: string;
  local_amount: number;
  home_amount: number;
  transactions: { name: string; date: string } | null;
};

async function loadRows(supabase: Db): Promise<{ withdrawals: WithdrawalRow[]; spends: SpendRow[] }> {
  const [withdrawals, spends] = await Promise.all([
    allRows((c) =>
      supabase
        .from("cash_withdrawals")
        .select("id, date, created_at, currency, local_amount, home_amount, written_off, note, fund_id", c)
        .order("id"),
    ),
    allRows((c) =>
      supabase
        .from("cash_spends")
        .select("withdrawal_id, transaction_id, local_amount, home_amount, transactions(name, date)", c)
        .order("transaction_id")
        .order("withdrawal_id"),
    ),
  ]);
  return { withdrawals: withdrawals as WithdrawalRow[], spends: spends as unknown as SpendRow[] };
}

function toWithdrawals(rows: WithdrawalRow[], spends: SpendRow[], skipTransaction: string | null): CashWithdrawal[] {
  return rows.map((w) => {
    const own = spends.filter((s) => s.withdrawal_id === w.id);
    const counted = own.filter((s) => s.transaction_id !== skipTransaction);
    const spentLocal = counted.reduce((n, s) => n + s.local_amount, 0);
    const spentHome = counted.reduce((n, s) => n + s.home_amount, 0);
    return {
      id: w.id,
      date: w.date,
      createdAt: w.created_at,
      currency: w.currency,
      localAmount: w.local_amount,
      homeAmount: w.home_amount,
      leftLocal: w.local_amount - w.written_off - spentLocal,
      leftHome: w.local_amount - w.written_off - spentLocal > 0 ? w.home_amount - spentHome : 0,
      note: w.note,
      fundId: w.fund_id,
      used: own.length > 0 || w.written_off > 0,
    };
  });
}

const newestFirst = <T extends { date: string }>(a: T, b: T) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0);

/** The user's cash, a pot per currency. */
export async function loadCashView(supabase: Db): Promise<CashView> {
  const { withdrawals, spends } = await loadRows(supabase);
  const all = toWithdrawals(withdrawals, spends, null);
  const currencies = [...new Set(all.map((w) => w.currency))];
  const pots = currencies.map((currency): CashPot => {
    const mine = all.filter((w) => w.currency === currency).sort((a, b) => newestFirst(a, b) || (a.createdAt < b.createdAt ? 1 : -1));
    const ids = new Set(mine.map((w) => w.id));
    const byTxn = new Map<string, CashSpend>();
    for (const s of spends) {
      if (!ids.has(s.withdrawal_id) || !s.transactions) continue;
      const seen = byTxn.get(s.transaction_id);
      if (seen) {
        seen.local += s.local_amount;
        seen.home += s.home_amount;
      } else {
        byTxn.set(s.transaction_id, { id: s.transaction_id, name: s.transactions.name, date: s.transactions.date, local: s.local_amount, home: s.home_amount });
      }
    }
    return {
      currency,
      leftLocal: mine.reduce((n, w) => n + Math.max(0, w.leftLocal), 0),
      leftHome: mine.reduce((n, w) => n + (w.leftLocal > 0 ? w.leftHome : 0), 0),
      withdrawals: mine,
      spends: [...byTxn.values()].sort(newestFirst),
    };
  });
  pots.sort((a, b) => newestFirst(a.withdrawals[0], b.withdrawals[0]));
  return { pots };
}

/**
 * The withdrawals the expense form can price cash from, by currency. Editing
 * a cash expense (`editing`) counts its own cash as still there, since saving
 * gives it back first.
 */
export async function loadCashSources(supabase: Db, editing: string | null): Promise<Record<string, CashSource[]>> {
  const { withdrawals, spends } = await loadRows(supabase);
  const out: Record<string, CashSource[]> = {};
  for (const w of toWithdrawals(withdrawals, spends, editing)) {
    if (w.leftLocal <= 0) continue;
    const { id, date, createdAt, localAmount, homeAmount, leftLocal, leftHome } = w;
    (out[w.currency] ??= []).push({ id, date, createdAt, localAmount, homeAmount, leftLocal, leftHome });
  }
  return out;
}

/** One withdrawal, or null for an unknown id or another user's. */
export async function loadWithdrawal(supabase: Db, id: string): Promise<CashWithdrawal | null> {
  if (!isId(id)) return null;
  const view = await loadCashView(supabase);
  for (const pot of view.pots) {
    const found = pot.withdrawals.find((w) => w.id === id);
    if (found) return found;
  }
  return null;
}

const mapError = (error: { code?: string } | null) => {
  if (error?.code === "PT410") throw new WithdrawalUsedError();
  if (error?.code === "P0002") throw new WithdrawalNotFoundError();
  if (error) throw error;
};

/** Records a withdrawal (`id` null) or changes one; returns its id. */
export async function saveCashWithdrawal(supabase: Db, id: string | null, input: WithdrawalInput): Promise<string> {
  const { data, error } = await supabase.rpc("save_cash_withdrawal", {
    p_id: id,
    p_date: input.date,
    p_currency: input.currency,
    p_local: input.localAmount,
    p_home: input.homeAmount,
    p_note: input.note ?? null,
  });
  mapError(error);
  const withdrawalId = data as string;
  if (input.fundId !== undefined) {
    // Cash bought with a trip's money: what's bought with it follows (database trigger).
    const linked = await supabase.from("cash_withdrawals").update({ fund_id: input.fundId }).eq("id", withdrawalId);
    if (linked.error) throw linked.error;
  }
  return withdrawalId;
}

/** Deletes a withdrawal none of whose cash is spent. */
export async function deleteCashWithdrawal(supabase: Db, id: string): Promise<void> {
  const { error } = await supabase.rpc("delete_cash_withdrawal", { p_id: id });
  mapError(error);
}

export type CloseCashInput = {
  currency: string;
  how: "spent" | "exchanged";
  categoryId: string | null;
  /** Exchanged back: the home amount received. */
  homeReceived: number | null;
  today: IsoDate;
  /** The expense's name, in the user's language. */
  name: string;
};

/** Everything left in a currency's pot: spent but not logged, or exchanged back. */
export async function closeCash(supabase: Db, input: CloseCashInput): Promise<void> {
  const { error } = await supabase.rpc("close_cash", {
    p_currency: input.currency,
    p_how: input.how,
    p_category_id: input.categoryId,
    p_home_received: input.homeReceived,
    p_today: input.today,
    p_name: input.name,
  });
  if (error?.code === "PT412") throw new NoCashLeftError();
  // The category is gone (a foreign key refused it).
  if (error?.code === "23503") throw new MissingReferenceError();
  if (error) throw error;
}
