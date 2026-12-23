import {
  formatGBP,
  fundBalance,
  fundCovers,
  fundHistory,
  fundProgressPercent,
  type FundEntry,
  type FundMovement,
  type IsoDate,
  type Txn,
} from "@/lib/calc";
import type { ContributionSource, FundDetails, FundMovementInput, SplitInputLine, WithdrawDestination } from "@/lib/validation/funds";
import { ensureCurrentPeriod } from "./ensurePeriod";
import { allRows } from "./paging";
import type { Db } from "./types";

/** One line of a fund's history: the calc entry plus what the row shows. */
export type FundHistoryItem = FundEntry & {
  /** "Added", "Withdrawn", or the expense's name. */
  title: string;
  note: string | null;
  /**
   * What the row says (F3): "budget" a budget's savings moved in (no note, not added by hand), "added"
   * added by hand, "withdrawn" taken out, "expense" spending paid from the fund.
   */
  source: "budget" | "added" | "withdrawn" | "expense";
};

export type FundView = {
  id: string;
  name: string;
  /** What was already saved when the fund was set up. */
  openingPence: number;
  /** Opening + contributions − withdrawals − spending paid from it; may be below zero. */
  balancePence: number;
  targetPence: number | null;
  targetDate: IsoDate | null;
  /** A Lucide icon name, or null to follow the name. */
  icon: string | null;
  /** A palette slot "1".."8", or null. */
  colour: string | null;
  /** A saving fund, or a trip's own money (step 5). */
  kind: "saving" | "trip";
  /** A trip's money: the trip it belongs to (its row opens the trip). */
  tripId?: string | null;
  /** Whole percent of the target saved; null without a target. */
  progressPercent: number | null;
  /** Newest first; fund-paid expenses are money out. */
  history: FundHistoryItem[];
};

/** An amount for one existing fund. */
export type SplitLine = { fundId: string; amountPence: number };

/** A period's savings still waiting to be moved into funds. */
export type WaitingPrompt = {
  periodId: string;
  start: IsoDate;
  end: IsoDate;
  /** The period's savings now (save_budget may have changed it since the prompt was made). */
  savingsPence: number;
  /** What "Move your savings" starts from; it may not add up to `savingsPence`. */
  prefill: SplitLine[];
  /** last_period: the latest confirmed split; setup: the split chosen at onboarding; none: nothing to go on. */
  prefillFrom: "last_period" | "setup" | "none";
};

export type SavingView = {
  funds: FundView[];
  waiting: WaitingPrompt[];
  /** The savings of the budget `today` is in, moved or not ("+£400.00 this budget", F1); 0 without one. */
  thisBudgetPence?: number;
  /** What each fund got from the latest budget's savings that were moved ("At £200 a budget", F3). */
  perBudget?: Record<string, number>;
};

/** A line of a confirmed split: an existing fund, or a new one created in the same confirm. */
export type ConfirmLine = SplitInputLine;
export type FundInput = FundDetails;
export type MovementInput = FundMovementInput;

/** The savings were already moved (or the period has nothing waiting). */
export class SavingsAlreadyMovedError extends Error {
  constructor() {
    super("These savings have already been moved.");
    this.name = "SavingsAlreadyMovedError";
  }
}

/** The split doesn't add up to the period's savings (they may have changed since the page loaded). */
export class SplitTotalError extends Error {
  constructor() {
    super("The amounts must add up to the savings for this period. Reload to see the latest figure.");
    this.name = "SplitTotalError";
  }
}

export class FundNotFoundError extends Error {
  constructor() {
    super("That fund wasn't found. Reload the page and try again.");
    this.name = "FundNotFoundError";
  }
}

/** Fund names are unique, ignoring case. */
export class FundNameTakenError extends Error {
  constructor(readonly takenName?: string) {
    const name = takenName;
    super(name ? `You already have a fund called ${name}.` : "You already have a fund with that name.");
    this.name = "FundNameTakenError";
  }
}

/** A withdrawal would take the fund below zero. */
export class InsufficientFundsError extends Error {
  constructor(readonly balancePence: number) {
    super("You can't withdraw more than the fund holds.");
    this.name = "InsufficientFundsError";
  }
}

/** A fund holds less than an overspend it was asked to cover. */
export class FundShortError extends Error {
  constructor(
    readonly fundName: string,
    readonly balancePence: number,
  ) {
    super(`${fundName} only has ${formatGBP(Math.max(0, balancePence))}.`);
    this.name = "FundShortError";
  }
}

/** A move between funds named the same fund twice. */
export class SameFundError extends Error {
  constructor() {
    super("Choose a different fund to move the money to.");
    this.name = "SameFundError";
  }
}

const isUniqueViolation = (e: { code?: string } | null) => e?.code === "23505";

/** A stored split ({fund_id: amount_pence}) as lines for the funds that still exist. */
function splitLines(split: unknown, fundIds: Set<string>): SplitLine[] {
  if (typeof split !== "object" || split === null || Array.isArray(split)) return [];
  return Object.entries(split as Record<string, unknown>)
    .filter((e): e is [string, number] => fundIds.has(e[0]) && Number.isSafeInteger(e[1]) && (e[1] as number) > 0)
    .map(([fundId, amountPence]) => ({ fundId, amountPence }));
}

/**
 * What the Saving tab shows: every fund (by name) with its balance, progress
 * and history, all from calc; and every savings prompt still waiting, oldest
 * first, for periods started by `today` (a "From next period" edit can create
 * next period's prompt early). Each is pre-filled with the most recent
 * confirmed split of an earlier period, else its own split (from onboarding).
 */
export async function loadSavingView(supabase: Db, today: IsoDate): Promise<SavingView> {
  const [fundsRes, movementRows, txnRows, promptsRes, tripsRes, additionsRes] = await Promise.all([
    supabase.from("funds").select("id, name, opening_pence, target_pence, target_date, icon, colour, kind").order("name"),
    allRows((count) => supabase.from("fund_movements").select("id, fund_id, date, kind, amount_pence, note", count).order("id")),
    allRows((count) =>
      supabase.from("transactions").select("id, name, amount_pence, date, category_id, fund_id", count).not("fund_id", "is", null).order("id"),
    ),
    supabase.from("savings_prompts").select("period_id, status, split, budget_periods(start_date, end_date, savings_pence)"),
    supabase.from("trips").select("id, fund_id").not("fund_id", "is", null),
    allRows((count) => supabase.from("fund_additions").select("id, movement_id", count).order("id")),
  ]);
  for (const r of [fundsRes, promptsRes, tripsRes]) if (r.error) throw r.error;
  const addedByHand = new Set(additionsRes.map((a) => a.movement_id));
  const tripOf = new Map(tripsRes.data!.map((t) => [t.fund_id!, t.id]));

  const movementsBy = Map.groupBy(movementRows, (m) => m.fund_id);
  const txnsBy = Map.groupBy(txnRows, (t) => t.fund_id!);

  const funds: FundView[] = fundsRes.data!.map((f) => {
    const rows = movementsBy.get(f.id) ?? [];
    const spent = txnsBy.get(f.id) ?? [];
    const movements: FundMovement[] = rows.map((m) => ({
      id: m.id,
      date: m.date,
      kind: m.kind as FundMovement["kind"],
      amountPence: m.amount_pence,
    }));
    const txns: Txn[] = spent.map((t) => ({
      id: t.id,
      amountPence: t.amount_pence,
      date: t.date,
      categoryId: t.category_id,
      fundId: t.fund_id,
    }));
    const noteOf = new Map(rows.map((m) => [m.id, m.note]));
    const nameOf = new Map(spent.map((t) => [t.id, t.name]));
    const balancePence = fundBalance(f.opening_pence, movements, txns);
    return {
      id: f.id,
      name: f.name,
      openingPence: f.opening_pence,
      balancePence,
      targetPence: f.target_pence,
      targetDate: f.target_date,
      icon: f.icon,
      colour: f.colour,
      kind: f.kind === "trip" ? "trip" : "saving",
      tripId: tripOf.get(f.id) ?? null,
      progressPercent: fundProgressPercent(balancePence, f.target_pence),
      history: fundHistory(movements, txns).map((e) => ({
        ...e,
        title: e.label === "expense" ? nameOf.get(e.refId)! : e.label === "contribution" ? "Added" : "Withdrawn",
        note: e.label === "expense" ? null : (noteOf.get(e.refId) ?? null),
        source:
          e.label === "expense"
            ? ("expense" as const)
            : e.label === "withdrawal"
              ? ("withdrawn" as const)
              : noteOf.get(e.refId) == null && !addedByHand.has(e.refId)
                ? ("budget" as const)
                : ("added" as const),
      })),
    };
  });

  const fundIds = new Set(funds.map((f) => f.id));
  const prompts = promptsRes
    .data!.flatMap((p) => (p.budget_periods ? [{ ...p, period: p.budget_periods }] : []))
    .toSorted((a, b) => (a.period.start_date < b.period.start_date ? -1 : 1));
  const confirmed = prompts.filter((p) => p.status === "confirmed");

  const waiting: WaitingPrompt[] = prompts
    .filter((p) => p.status === "waiting" && p.period.start_date <= today)
    .map((p) => {
      const last = confirmed.findLast((c) => c.period.start_date < p.period.start_date);
      const fromLast = last ? splitLines(last.split, fundIds) : [];
      const own = splitLines(p.split, fundIds);
      const [prefill, prefillFrom] =
        last && fromLast.length > 0
          ? [fromLast, "last_period" as const]
          : own.length > 0
            ? [own, "setup" as const]
            : [[], "none" as const];
      return {
        periodId: p.period_id,
        start: p.period.start_date,
        end: p.period.end_date,
        savingsPence: p.period.savings_pence,
        prefill,
        prefillFrom,
      };
    });

  const current = prompts.find((p) => p.period.start_date <= today && today <= p.period.end_date);
  const latest = confirmed.at(-1);
  const perBudget = Object.fromEntries((latest ? splitLines(latest.split, fundIds) : []).map((l) => [l.fundId, l.amountPence]));
  return { funds, waiting, thisBudgetPence: current?.period.savings_pence ?? 0, perBudget };
}

/**
 * Moves a period's waiting savings into funds in one transaction
 * (`confirm_savings_split`): one contribution per fund given more than £0,
 * dated `today` (the user's, from the server), any new funds created first,
 * and the prompt marked confirmed. Throws SplitTotalError when the total
 * isn't the period's current savings, SavingsAlreadyMovedError when there is
 * nothing waiting (e.g. a second confirm), FundNotFoundError for a fund that
 * isn't the user's, and FundNameTakenError for a new fund's taken name.
 */
export async function confirmSavingsSplit(
  supabase: Db,
  periodId: string,
  split: ConfirmLine[],
  today: IsoDate,
): Promise<string | null> {
  const { data, error } = await supabase.rpc("confirm_savings_split", {
    p_period_id: periodId,
    p_date: today,
    p_split: split.map((line) =>
      "fundId" in line
        ? { fund_id: line.fundId, amount_pence: line.amountPence }
        : { new_name: line.newFund.name, new_target_pence: line.newFund.targetPence, amount_pence: line.amountPence },
    ),
  });
  if (!error) return (data as string | null) ?? null;
  if (error.code === "PT409" || error.code === "P0002") throw new SavingsAlreadyMovedError();
  if (error.code === "PT422") throw new SplitTotalError();
  if (error.code === "PT404") throw new FundNotFoundError();
  if (isUniqueViolation(error)) throw new FundNameTakenError();
  throw error;
}

const fundRow = (input: FundInput) => ({
  name: input.name,
  target_pence: input.targetPence,
  target_date: input.targetDate,
  ...(input.icon !== undefined ? { icon: input.icon } : {}),
  ...(input.colour !== undefined ? { colour: input.colour } : {}),
});

/** Creates a fund with nothing in it yet. Throws FundNameTakenError when the name is taken, ignoring case. */
export async function createFund(supabase: Db, input: FundInput): Promise<string> {
  const { data, error } = await supabase.from("funds").insert(fundRow(input)).select("id").single();
  if (isUniqueViolation(error)) throw new FundNameTakenError(input.name);
  if (error) throw error;
  return data.id;
}

/** Changes a fund's name, target and target date (its money is untouched). */
export async function updateFund(supabase: Db, fundId: string, input: FundInput): Promise<void> {
  const { data, error } = await supabase.from("funds").update(fundRow(input)).eq("id", fundId).select("id");
  if (isUniqueViolation(error)) throw new FundNameTakenError(input.name);
  if (error) throw error;
  if (data.length === 0) throw new FundNotFoundError();
}

/** Whether a fund can pay `amountPence`. Editing (`expenseId`), what that expense already took from it is added back. */
export type FundCanPay = { ok: true } | { ok: false; name: string; balancePence: number };

export async function fundCanPay(supabase: Db, fundId: string, amountPence: number, expenseId: string | null): Promise<FundCanPay> {
  const [fund, balance, own] = await Promise.all([
    supabase.from("funds").select("name").eq("id", fundId).maybeSingle(),
    balanceOf(supabase, fundId),
    expenseId
      ? supabase.from("transactions").select("fund_id, amount_pence").eq("id", expenseId).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);
  if (fund.error) throw fund.error;
  if (own.error) throw own.error;
  // An unknown fund is the save's to refuse (it can't reference one); only a real pot is checked here.
  if (!fund.data || balance === null) return { ok: true };
  const ownPence = own.data?.fund_id === fundId ? own.data.amount_pence : 0;
  return fundCovers(balance, amountPence, ownPence) ? { ok: true } : { ok: false, name: fund.data.name, balancePence: balance };
}

/** A fund's balance now, from calc, or null when the user has no such fund. */
export async function balanceOf(supabase: Db, fundId: string): Promise<number | null> {
  const [fund, movements, txns] = await Promise.all([
    supabase.from("funds").select("opening_pence").eq("id", fundId).maybeSingle(),
    allRows((count) => supabase.from("fund_movements").select("id, date, kind, amount_pence", count).eq("fund_id", fundId).order("id")),
    allRows((count) =>
      supabase.from("transactions").select("id, amount_pence, date, category_id, fund_id", count).eq("fund_id", fundId).order("id"),
    ),
  ]);
  if (fund.error) throw fund.error;
  if (!fund.data) return null;
  return fundBalance(
    fund.data.opening_pence,
    movements.map((m) => ({ id: m.id, date: m.date, kind: m.kind as FundMovement["kind"], amountPence: m.amount_pence })),
    txns.map((t) => ({ id: t.id, amountPence: t.amount_pence, date: t.date, categoryId: t.category_id, fundId: t.fund_id })),
  );
}

/**
 * Records money added to a fund outside the savings prompt, in one transaction (`add_money_to_fund`, 0040),
 * returning the addition's id for the toast's Undo (FA1). "spending" means it came from this month's
 * spending money: the current period's unassigned carry goes down by the amount, with a to_fund adjustment
 * that D8 shows as "To savings" (D8s), and the contribution is noted "From <Month> spending". "elsewhere"
 * changes only the fund. Throws FundNotFoundError when the user has no such fund.
 */
export async function addMoneyToFund(
  supabase: Db,
  today: IsoDate,
  fundId: string,
  input: Pick<MovementInput, "amountPence" | "date" | "note">,
  source: ContributionSource,
): Promise<string> {
  const period = source === "spending" ? await ensureCurrentPeriod(supabase, today) : null;
  if (source === "spending" && !period) throw new Error("addMoneyToFund: no budget to take the money from");
  const { data, error } = await supabase.rpc("add_money_to_fund", {
    p_fund_id: fundId,
    p_date: input.date,
    p_amount_pence: input.amountPence,
    ...(input.note ? { p_note: input.note } : {}),
    ...(period ? { p_from_period_id: period.id } : {}),
  });
  if (!error) return data as string;
  if (error.code === "PT404") throw new FundNotFoundError();
  throw error;
}

/** Undo of addMoneyToFund: the money leaves the fund, and goes back to this month's spending money when it came from there. */
export async function undoAddMoneyToFund(supabase: Db, id: string): Promise<void> {
  const { error } = await supabase.rpc("undo_add_money_to_fund", { p_id: id });
  if (error) throw error;
}

export type { ContributionSource, WithdrawDestination } from "@/lib/validation/funds";

/** A withdrawal refused for the balance: the fund's balance now, for the message. */
async function insufficient(supabase: Db, fundId: string): Promise<InsufficientFundsError> {
  return new InsufficientFundsError(Math.max(0, (await balanceOf(supabase, fundId)) ?? 0));
}

/**
 * Takes money out of a fund in one transaction (`withdraw_from_fund`), with
 * the balance checked there. "spending" also adds it to the current period's
 * spending money (its unassigned carry, with a from_fund adjustment the
 * Budget tab lists) and notes "Moved to <Month> spending" on the withdrawal;
 * "out" changes only the fund. Throws InsufficientFundsError for more than
 * the fund holds and FundNotFoundError for a fund that isn't the user's.
 */
export async function withdrawFromFund(
  supabase: Db,
  today: IsoDate,
  fundId: string,
  input: MovementInput,
  destination: WithdrawDestination,
): Promise<string> {
  const period = destination === "spending" ? await ensureCurrentPeriod(supabase, today) : null;
  if (destination === "spending" && !period) throw new Error("withdrawFromFund: no budget to add the money to");
  const { data, error } = await supabase.rpc("withdraw_from_fund", {
    p_fund_id: fundId,
    p_date: input.date,
    p_amount_pence: input.amountPence,
    ...(input.note ? { p_note: input.note } : {}),
    ...(period ? { p_to_period_id: period.id } : {}),
  });
  if (!error) return data as string;
  if (error.code === "PT404") throw new FundNotFoundError();
  if (error.code === "PT422") throw await insufficient(supabase, fundId);
  throw error;
}

/**
 * Moves money from one fund to another in one transaction
 * (`move_between_funds`): a withdrawal noted "To <fund>" and a contribution
 * noted "From <fund>", same date. The budget is untouched. Throws
 * SameFundError, InsufficientFundsError (more than the first fund holds) and
 * FundNotFoundError (either fund isn't the user's).
 */
export async function moveBetweenFunds(
  supabase: Db,
  fromId: string,
  toId: string,
  input: Pick<MovementInput, "amountPence" | "date" | "note">,
): Promise<string> {
  if (fromId === toId) throw new SameFundError();
  const { data, error } = await supabase.rpc("move_between_funds", {
    p_from_id: fromId,
    p_to_id: toId,
    p_date: input.date,
    p_amount_pence: input.amountPence,
    ...(input.note ? { p_note: input.note } : {}),
  });
  if (!error) return data as string;
  if (error.code === "PT404") throw new FundNotFoundError();
  if (error.code === "PT422") throw await insufficient(supabase, fromId);
  throw error;
}

/** The money has moved on since (a fund holds less than it got, or it was undone already): Undo can't put it back. */
export class FundChangeGoneError extends Error {
  constructor() {
    super("That money has moved since, so this can't be undone.");
    this.name = "FundChangeGoneError";
  }
}

/**
 * Undo on a withdrawal's, a move's or Move to funds' toast (`undo_fund_change`, 0041): the movements go and
 * the budget is as it was; moved savings wait to be moved again. Throws FundChangeGoneError once the money
 * has moved on.
 */
export async function undoFundChange(supabase: Db, id: string): Promise<void> {
  const { error } = await supabase.rpc("undo_fund_change", { p_id: id });
  if (!error) return;
  if (error.code === "PT409") throw new FundChangeGoneError();
  throw error;
}

/** The fund still holds money (Delete fund, F2): withdraw it or move it first. */
export class FundNotEmptyError extends Error {
  constructor() {
    super("Withdraw or move the money in this fund first.");
    this.name = "FundNotEmptyError";
  }
}

/** The fund paid for expenses (or moved money into a budget), whose history needs it: it stays. */
export class FundInUseError extends Error {
  constructor() {
    super("This fund paid for expenses, so it stays to keep their history.");
    this.name = "FundInUseError";
  }
}

/**
 * Delete fund (F2): only a saving fund holding £0.00; its movements go with it. A fund other rows still
 * point at (expenses paid from it, a budget it moved money into) is refused, so their history stays.
 */
export async function deleteFund(supabase: Db, id: string): Promise<void> {
  // One step: the database deletes it only while it holds nothing (delete_fund, 0042).
  const { error } = await supabase.rpc("delete_fund", { p_fund_id: id });
  if (!error) return;
  if (error.code === "PT404") throw new FundNotFoundError();
  if (error.code === "PT422") throw new FundNotEmptyError();
  if (error.code === "23503") throw new FundInUseError();
  throw error;
}
