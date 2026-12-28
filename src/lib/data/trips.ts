import { costKind, formatTripRange, tripPlan, tripSpentPence, daysBetween, type IsoDate } from "@/lib/calc";
import { isId, type Kind } from "@/lib/validation/budgetEdit";
import type { TripCostInput, TripInput, TripStopInput } from "@/lib/validation/trip";
import { loadSavingView } from "./funds";
import { isAutomatic } from "./automatic";
import type { ExpenseTxn } from "./expenses";
import { MissingReferenceError, TransactionNotFoundError } from "./errors";
import { allRows } from "./paging";
import { spendSourceReader } from "./spendSource";
import type { Db } from "./types";

/**
 * Trips (§5.12): a label on expenses, never a budget. Expenses keep counting
 * in their budget (or fund) exactly as before. An expense belongs to trip T
 * when its trip_override is false and its date is within T's dates
 * (automatic), or its trip_override is true and trip_id = T (added by hand).
 * trip_override with no trip_id means "not in any trip". Trips never overlap
 * (0009_trips.sql), so an expense's date falls in at most one.
 */

export type Trip = {
  id: string;
  name: string;
  place: string | null;
  startDate: IsoDate;
  endDate: IsoDate;
  /** An emoji flag picked from the name (or by hand); null shows a plane. */
  flag: string | null;
  /** Everything the trip should cost, all in; null for a trip that is only tracked. */
  budgetPence: number | null;
  /** The trip's own money (a fund of kind "trip"), or null. */
  fundId: string | null;
  /** When "what's left after the trip" was answered, or null. */
  leftoverHandledAt: string | null;
  /** The day the trip got its budget, for its saving pace (H2-3); null without one. */
  budgetSetOn: IsoDate | null;
};

/** A known cost; `transactionId` is the expense it was paid with (R134), whose amount is its price. */
export type TripCostView = TripCostInput & { id: string; transactionId?: string | null };
type TripStopView = TripStopInput & { id: string };
/** A trip's known costs (oldest first) and stops (in date order). */
export type TripPlanRows = { costs: TripCostView[]; stops: TripStopView[] };

/** An expense on the trip screen: as the Expenses tab lists it, plus whether it was added or removed by hand. */
export type TripTxn = ExpenseTxn & {
  tripOverride: boolean;
  /** The expense's note ("London–Taipei"), for the Paid before the trip card (H4-15). */
  note?: string | null;
  /** Its category's own icon, if one was picked. */
  categoryIcon?: string | null;
};

/** The expense form's Trip row: automatic (by date), not in a trip, or a trip's id. */
export type TripChoice = "auto" | "none" | string;

/** The dates overlap another of the user's trips. */
export class TripOverlapError extends Error {
  constructor(readonly other: Pick<Trip, "name" | "startDate" | "endDate"> | null) {
    super(
      other
        ? `These dates overlap your trip “${other.name}” (${formatTripRange(other.startDate, other.endDate)}). Trips can't overlap.`
        : "These dates overlap another trip. Trips can't overlap.",
    );
    this.name = "TripOverlapError";
  }
}

/** A new stop would share days with another stop in a way trimming can't fix (`add_trip_stop`, 0040). */
export class StopOverlapError extends Error {
  constructor(readonly place: string) {
    super(`These dates overlap ${place}. Change its dates first, or pick other dates.`);
    this.name = "StopOverlapError";
  }
}

/** The trip isn't one of the user's (or has been deleted). */
export class TripNotFoundError extends Error {
  constructor() {
    super("This trip no longer exists. It may have been deleted in another tab.");
    this.name = "TripNotFoundError";
  }
}

/** "End trip" on a trip whose dates don't include today. */
export class TripNotCurrentError extends Error {
  constructor() {
    super("This trip isn't on today, so it can't end today.");
    this.name = "TripNotCurrentError";
  }
}

const TRIP_COLUMNS = "id, name, place, start_date, end_date, flag, budget_pence, fund_id, leftover_handled_at, budget_set_on";
type TripRow = {
  id: string;
  name: string;
  place: string | null;
  start_date: string;
  end_date: string;
  flag: string | null;
  budget_pence: number | null;
  fund_id: string | null;
  leftover_handled_at: string | null;
  budget_set_on: string | null;
};
const toTrip = (r: TripRow): Trip => ({
  id: r.id,
  name: r.name,
  place: r.place,
  startDate: r.start_date,
  endDate: r.end_date,
  flag: r.flag,
  budgetPence: r.budget_pence,
  fundId: r.fund_id,
  leftoverHandledAt: r.leftover_handled_at,
  budgetSetOn: r.budget_set_on as IsoDate | null,
});
const columns = (input: TripInput) => ({
  name: input.name,
  place: input.place,
  start_date: input.startDate,
  end_date: input.endDate,
  ...(input.flag !== undefined ? { flag: input.flag } : {}),
  ...(input.budgetPence !== undefined ? { budget_pence: input.budgetPence } : {}),
});

/**
 * Creates the trip's own money: a fund of kind "trip" named after it ("Japan", or "Japan trip"
 * when a fund already has that name), with the budget as its target by the first day.
 */
async function createTripFund(supabase: Db, input: Pick<TripInput, "name" | "startDate"> & { budgetPence: number }): Promise<string> {
  const { data: taken, error: takenError } = await supabase.from("funds").select("name");
  if (takenError) throw takenError;
  const used = new Set(taken.map((f) => f.name.toLowerCase()));
  const base = input.name.slice(0, 44);
  const name = [base, `${base} trip`, `${base} trip 2`, `${base} trip 3`].find((n) => !used.has(n.toLowerCase())) ?? `${base} ${Date.now() % 1000}`;
  const { data, error } = await supabase
    .from("funds")
    .insert({ name, kind: "trip", target_pence: input.budgetPence, target_date: input.startDate })
    .select("id")
    .single();
  if (error) throw error;
  return data.id;
}

/** The user's trip that overlaps `input`'s dates (other than `exceptId`), to name it in TripOverlapError. */
async function overlapError(supabase: Db, input: TripInput, exceptId: string | null): Promise<TripOverlapError> {
  let query = supabase.from("trips").select(TRIP_COLUMNS).lte("start_date", input.endDate).gte("end_date", input.startDate);
  if (exceptId) query = query.neq("id", exceptId);
  const { data } = await query.limit(1);
  return new TripOverlapError(data?.[0] ? toTrip(data[0]) : null);
}

/** Trips that have their own money, for Take out cash's Paid from. */
export async function listTripMoney(supabase: Db): Promise<{ fundId: string; name: string; startDate: string; endDate: string }[]> {
  return (await listTrips(supabase)).flatMap((t) => (t.fundId ? [{ fundId: t.fundId, name: t.name, startDate: t.startDate, endDate: t.endDate }] : []));
}

/** The user's trips, latest first. */
export async function listTrips(supabase: Db): Promise<Trip[]> {
  const { data, error } = await supabase.from("trips").select(TRIP_COLUMNS).order("start_date", { ascending: false });
  if (error) throw error;
  return data.map(toTrip);
}

/** One of the user's trips, or null for an unknown id or another user's. */
export async function loadTrip(supabase: Db, id: string): Promise<Trip | null> {
  if (!isId(id)) return null;
  const { data, error } = await supabase.from("trips").select(TRIP_COLUMNS).eq("id", id).maybeSingle();
  if (error) throw error;
  return data ? toTrip(data) : null;
}

/** The trip whose dates include `date`, or null. */
export async function tripCovering(supabase: Db, date: IsoDate): Promise<Trip | null> {
  const { data, error } = await supabase.from("trips").select(TRIP_COLUMNS).lte("start_date", date).gte("end_date", date).maybeSingle();
  if (error) throw error;
  return data ? toTrip(data) : null;
}

/** Creates a trip and returns its id. Throws TripOverlapError when its dates overlap another trip. */
export async function createTrip(supabase: Db, input: TripInput): Promise<string> {
  const { data, error } = await supabase.from("trips").insert(columns(input)).select("id").single();
  if (error?.code === "23P01") throw await overlapError(supabase, input, null);
  if (error) throw error;
  let fundId: string | null = null;
  try {
    if (input.budgetPence) {
      fundId = await createTripFund(supabase, { ...input, budgetPence: input.budgetPence });
      const linked = await supabase.from("trips").update({ fund_id: fundId }).eq("id", data.id);
      if (linked.error) throw linked.error;
    }
    for (const cost of input.costs ?? []) await addTripCost(supabase, data.id, cost);
    // New trip's stops (H3-15), in date order: the same rules as adding one later.
    for (const stop of [...(input.stops ?? [])].sort((a, b) => (a.startDate < b.startDate ? -1 : 1))) await addTripStop(supabase, data.id, stop);
  } catch (e) {
    // All or nothing: a half-made trip is taken away again, and its money with it (made just now, so empty).
    await supabase.from("trips").delete().eq("id", data.id);
    if (fundId) await supabase.from("funds").delete().eq("id", fundId);
    throw e;
  }
  return data.id;
}

/** Replaces a trip's name, place and dates. Which expenses join follows the new dates. */
export async function updateTrip(supabase: Db, id: string, input: TripInput): Promise<void> {
  if (!isId(id)) throw new TripNotFoundError();
  const { data, error } = await supabase.from("trips").update(columns(input)).eq("id", id).select("id, fund_id");
  if (error?.code === "23P01") throw await overlapError(supabase, input, id);
  if (error) throw error;
  if (data.length === 0) throw new TripNotFoundError();
  // A budget added later gives the trip its money; taking the budget away keeps the money.
  if (input.budgetPence && !data[0].fund_id) {
    const fundId = await createTripFund(supabase, { ...input, budgetPence: input.budgetPence });
    const linked = await supabase.from("trips").update({ fund_id: fundId }).eq("id", id);
    if (linked.error) throw linked.error;
  } else if (input.budgetPence && data[0].fund_id) {
    const target = await supabase.from("funds").update({ target_pence: input.budgetPence, target_date: input.startDate }).eq("id", data[0].fund_id);
    if (target.error) throw target.error;
  }
}

/** A trip's known costs and stops. */
export async function loadTripPlan(supabase: Db, tripId: string): Promise<TripPlanRows> {
  const [costs, stops] = await Promise.all([
    supabase
      .from("trip_costs")
      .select("id, name, planned_pence, paid_pence, booked, transaction_id, transactions(amount_pence)")
      .eq("trip_id", tripId)
      .order("created_at")
      .order("id"),
    supabase.from("trip_stops").select("id, place, flag, start_date, end_date").eq("trip_id", tripId).order("start_date").order("id"),
  ]);
  if (costs.error) throw costs.error;
  if (stops.error) throw stops.error;
  return {
    // A cost paid with an expense costs what the expense says, even after the expense is edited.
    costs: costs.data.map((c) => ({
      id: c.id,
      name: c.name,
      plannedPence: c.planned_pence,
      paidPence: c.transactions?.amount_pence ?? c.paid_pence,
      booked: c.booked,
      transactionId: c.transaction_id,
    })),
    stops: stops.data.map((t) => ({ id: t.id, place: t.place, flag: t.flag, startDate: t.start_date, endDate: t.end_date })),
  };
}

const costRow = (c: TripCostInput) => ({ name: c.name, planned_pence: c.plannedPence, paid_pence: c.booked ? c.paidPence : null, booked: c.booked });

/** The cost is already paid with an expense, or the expense already pays another cost. */
export class TripCostLinkedError extends Error {
  constructor() {
    super("This is already paid with an expense.");
    this.name = "TripCostLinkedError";
  }
}

/**
 * "Mark as paid" on a known cost (R134, FX3): adds its expense (named after the cost, paid from the
 * trip's money, in the trip) or links one already logged, and books the cost at that amount, in one
 * step (`mark_trip_cost_paid`). The trip then counts it once. Returns the expense's id. Throws
 * TripNotFoundError for a cost, expense or category that isn't the user's, and TripCostLinkedError
 * when either side is already linked.
 */
export async function markTripCostPaid(
  supabase: Db,
  costId: string,
  how: { link: string } | { add: { amountPence: number; date: IsoDate; categoryId: string } },
): Promise<string> {
  const ids = "link" in how ? [costId, how.link] : [costId, how.add.categoryId];
  if (!ids.every(isId)) throw new TripNotFoundError();
  const { data, error } = await supabase.rpc(
    "mark_trip_cost_paid",
    "link" in how
      ? { p_cost_id: costId, p_transaction_id: how.link }
      : { p_cost_id: costId, p_amount_pence: how.add.amountPence, p_date: how.add.date, p_category_id: how.add.categoryId },
  );
  if (error?.code === "P0002") throw new TripNotFoundError();
  if (error?.code === "PT409") throw new TripCostLinkedError();
  if (error) throw error;
  return data as string;
}

export async function addTripCost(supabase: Db, tripId: string, cost: TripCostInput): Promise<string> {
  const { data, error } = await supabase.from("trip_costs").insert({ trip_id: tripId, ...costRow(cost) }).select("id").single();
  if (error?.code === "23503") throw new TripNotFoundError();
  if (error) throw error;
  return data.id;
}

/** Saves a cost. Un-booking it unlinks its expense, which then counts as the trip's spending again (R134). */
export async function updateTripCost(supabase: Db, costId: string, cost: TripCostInput): Promise<void> {
  const row = cost.booked ? costRow(cost) : { ...costRow(cost), transaction_id: null };
  const { data, error } = await supabase.from("trip_costs").update(row).eq("id", costId).select("id");
  if (error) throw error;
  if (data.length === 0) throw new TripNotFoundError();
}

/**
 * "Mark as booked" on a saved trip (H1-12, FX3): the real price books the cost and pays it with one
 * expense. The expense the person picked (`linkTxnId`) is linked; else the trip's own unlinked expense of
 * exactly that amount and the same kind as the cost (a flight for Flights, a hotel for Stay, by its name or
 * category; logged first, R29); otherwise an expense is added, dated today, in a category called Travel,
 * Holiday or Flights (else the trip's most-used). Returns the expense's id.
 */
export async function bookTripCost(supabase: Db, costId: string, paidPence: number, today: IsoDate, linkTxnId?: string): Promise<string> {
  if (!isId(costId)) throw new TripNotFoundError();
  if (linkTxnId !== undefined) return markTripCostPaid(supabase, costId, { link: linkTxnId });
  const { data: cost, error } = await supabase.from("trip_costs").select("trip_id, name").eq("id", costId).maybeSingle();
  if (error) throw error;
  if (!cost) throw new TripNotFoundError();
  const [txns, linked] = await Promise.all([
    tripTransactions(supabase, cost.trip_id),
    supabase.from("trip_costs").select("transaction_id").eq("trip_id", cost.trip_id).not("transaction_id", "is", null),
  ]);
  if (linked.error) throw linked.error;
  const taken = new Set(linked.data.map((c) => c.transaction_id));
  const kind = costKind(cost.name);
  const sameKind = (t: TripTxn) => t.name.trim().toLowerCase() === cost.name.trim().toLowerCase() || (kind !== null && (costKind(t.name) === kind || costKind(t.categoryName) === kind));
  const logged = txns.find((t) => t.amountPence === paidPence && !taken.has(t.id) && sameKind(t));
  if (logged) return markTripCostPaid(supabase, costId, { link: logged.id });
  const cats = await supabase.from("categories").select("id, name").order("name");
  if (cats.error) throw cats.error;
  const travel = cats.data.find((c) => /^(travel|travelling|holidays?|flights?|旅遊|旅行|機票)$/i.test(c.name.trim()));
  const categoryId = travel?.id ?? (await tripCashCategory(supabase, cost.trip_id));
  return markTripCostPaid(supabase, costId, { add: { amountPence: paidPence, date: today, categoryId } });
}

export async function deleteTripCost(supabase: Db, costId: string): Promise<void> {
  const { error } = await supabase.from("trip_costs").delete().eq("id", costId);
  if (error) throw error;
}

/**
 * Adds a stop in one go (`add_trip_stop`, 0040). One starting inside an earlier stop and running past its
 * end ends that one the day before (H3-17); any other overlap is refused with StopOverlapError, so no two
 * stops share a day. A stop outside the trip's dates makes the trip longer (TripOverlapError if that
 * overlaps another trip).
 */
export async function addTripStop(supabase: Db, tripId: string, stop: TripStopInput): Promise<string> {
  if (!isId(tripId)) throw new TripNotFoundError();
  const { data, error } = await supabase.rpc("add_trip_stop", {
    p_trip_id: tripId,
    p_place: stop.place,
    p_flag: stop.flag as string,
    p_start: stop.startDate,
    p_end: stop.endDate,
  });
  if (error?.code === "PT404") throw new TripNotFoundError();
  if (error?.code === "PT409") throw new StopOverlapError(error.details ?? "");
  if (error?.code === "23P01") {
    const trip = await loadTrip(supabase, tripId);
    const start = trip && trip.startDate < stop.startDate ? trip.startDate : stop.startDate;
    const end = trip && trip.endDate > stop.endDate ? trip.endDate : stop.endDate;
    throw await overlapError(supabase, { startDate: start, endDate: end } as TripInput, tripId);
  }
  if (error) throw error;
  return data as string;
}

export async function deleteTripStop(supabase: Db, stopId: string): Promise<void> {
  const { error } = await supabase.from("trip_stops").delete().eq("id", stopId);
  if (error) throw error;
}

/**
 * Moves everything left in an ended trip's pot (H4-2), once: to a saving fund, or with null into this
 * month's budget (`move_trip_leftover`, 0040). Returns the amount moved.
 */
export async function moveTripLeftover(supabase: Db, tripId: string, toFundId: string | null, today: IsoDate): Promise<number> {
  if (!isId(tripId)) throw new TripNotFoundError();
  const { data, error } = await supabase.rpc("move_trip_leftover", { p_trip_id: tripId, p_to_fund_id: toFundId as string, p_today: today });
  if (error?.code === "PT404") throw new TripNotFoundError();
  if (error) throw error;
  return data as number;
}

/** The toast's Undo (H4-3): every penny back in the trip's pot, and the trip asks again. */
export async function undoTripLeftover(supabase: Db, tripId: string): Promise<void> {
  const { error } = await supabase.rpc("undo_trip_leftover", { p_trip_id: tripId });
  if (error) throw error;
}

export type CashAnswer = "kept" | "exchanged" | "spent";

/** What happened to the trip's leftover cash (H4-8, `answer_trip_cash`, 0040). Spent needs a category and a name. */
export async function answerTripCash(
  supabase: Db,
  tripId: string,
  a: { currency: string; answer: CashAnswer; categoryId: string | null; name: string | null },
  today: IsoDate,
): Promise<void> {
  if (!isId(tripId)) throw new TripNotFoundError();
  const { error } = await supabase.rpc("answer_trip_cash", {
    p_trip_id: tripId,
    p_currency: a.currency,
    p_answer: a.answer,
    p_category_id: a.categoryId as string,
    p_today: today,
    p_name: a.name as string,
  });
  if (error?.code === "PT404") throw new TripNotFoundError();
  if (error) throw error;
}

/** The toast's Undo (H4-3c): that currency's cash back exactly as it was. */
export async function undoTripCashAnswer(supabase: Db, tripId: string, currency: string): Promise<void> {
  const { error } = await supabase.rpc("undo_trip_cash_answer", { p_trip_id: tripId, p_currency: currency });
  if (error) throw error;
}

/** The trip's own cash still in hand, a row per currency not answered yet, the most first (`trip_cash`, 0040). */
export type TripCash = { currency: string; leftLocal: number; leftHomePence: number };

export async function loadTripCash(supabase: Db, tripId: string): Promise<TripCash[]> {
  if (!isId(tripId)) return [];
  const { data, error } = await supabase.rpc("trip_cash", { p_trip_id: tripId });
  if (error) throw error;
  return (data ?? []).map((r) => ({ currency: r.currency, leftLocal: Number(r.left_local), leftHomePence: Number(r.left_home) }));
}

/** The category the trip's cash spending used most (then its spending as a whole): where "I spent it" goes. */
export async function tripCashCategory(supabase: Db, tripId: string): Promise<string> {
  const txns = await tripTransactions(supabase, tripId);
  const count = (list: TripTxn[]) => {
    const n = new Map<string, number>();
    for (const t of list) if (t.categoryId) n.set(t.categoryId, (n.get(t.categoryId) ?? 0) + 1);
    return [...n.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  };
  const id = count(txns.filter((t) => t.cash)) ?? count(txns);
  if (id) return id;
  const { data, error } = await supabase.from("categories").select("id").order("name").limit(1);
  if (error) throw error;
  if (!data[0]) throw new MissingReferenceError();
  return data[0].id;
}

export type TripEnding = {
  /** Where the leftover went (null: this month's budget); null until it was moved. */
  leftover: { amountPence: number; fundName: string | null } | null;
  /** What happened to the cash, a row per currency answered (oldest answer first). */
  cash: CashAnswerView[];
};
export type CashAnswerView = { answer: CashAnswer; currency: string; localAmount: number; homePence: number };

/** What the trip says once it has ended (H4-3, H4-3c, H4-5b). */
export async function loadTripEnding(supabase: Db, tripId: string): Promise<TripEnding> {
  const [left, cash] = await Promise.all([
    supabase.from("trip_leftovers").select("amount_pence, fund_id, funds(name)").eq("trip_id", tripId).maybeSingle(),
    supabase.from("trip_cash_answers").select("answer, currency, local_amount, home_amount").eq("trip_id", tripId).order("created_at").order("currency"),
  ]);
  if (left.error) throw left.error;
  if (cash.error) throw cash.error;
  const fund = left.data?.funds as { name: string } | { name: string }[] | null | undefined;
  const fundName = Array.isArray(fund) ? (fund[0]?.name ?? null) : (fund?.name ?? null);
  return {
    leftover: left.data ? { amountPence: left.data.amount_pence, fundName } : null,
    cash: cash.data.map((c) => ({ answer: c.answer as CashAnswer, currency: c.currency, localAmount: c.local_amount, homePence: c.home_amount })),
  };
}

/**
 * "Back home? End your trip?": the trip covering `today` now ends today.
 * Throws TripNotCurrentError when its dates don't include today (nothing
 * changes) and TripNotFoundError for an unknown trip or another user's.
 */
export async function endTrip(supabase: Db, id: string, today: IsoDate): Promise<void> {
  if (!isId(id)) throw new TripNotFoundError();
  const { data, error } = await supabase
    .from("trips")
    .update({ end_date: today })
    .eq("id", id)
    .lte("start_date", today)
    .gte("end_date", today)
    .select("id");
  if (error) throw error;
  if (data.length === 0) throw (await loadTrip(supabase, id)) ? new TripNotCurrentError() : new TripNotFoundError();
}

/** The start of the user's next trip after `date`, or null: "Start a trip" ends its suggestion before it. */
export async function nextTripStart(supabase: Db, date: IsoDate): Promise<IsoDate | null> {
  const { data, error } = await supabase
    .from("trips")
    .select("start_date")
    .gt("start_date", date)
    .order("start_date")
    .limit(1);
  if (error) throw error;
  return data[0]?.start_date ?? null;
}

/** Deletes a trip. Expenses stay; those added to it by hand become automatic again (a trigger, in the same statement). */
export async function deleteTrip(supabase: Db, id: string): Promise<void> {
  if (!isId(id)) throw new TripNotFoundError();
  const { data, error } = await supabase.from("trips").delete().eq("id", id).select("id");
  if (error) throw error;
  if (data.length === 0) throw new TripNotFoundError();
}

const TXN_COLUMNS =
  "id, name, notes, amount_pence, date, category_id, fund_id, debt_id, recurring_rule_id, source, trip_override, paid_with, cash_currency, cash_amount, categories(name, kind, icon), funds(name, kind)";

async function selectTxns(supabase: Db, filter: string): Promise<TripTxn[]> {
  const [data, sourceOf] = await Promise.all([
    allRows((count) =>
      supabase
        .from("transactions")
        .select(TXN_COLUMNS, count)
        .or(filter)
        .order("date", { ascending: false })
        .order("id", { ascending: false }),
    ),
    // A trip's own money reads as the trip, as on Expenses.
    spendSourceReader(supabase),
  ]);
  return data.map((t) => ({
    id: t.id,
    name: t.name,
    amountPence: t.amount_pence,
    date: t.date,
    categoryId: t.category_id,
    categoryName: t.categories?.name ?? "",
    categoryKind: (t.categories?.kind ?? "want") as Kind,
    fundId: t.fund_id,
    fundName: t.funds?.name ?? null,
    source: sourceOf(t.fund_id, t.funds),
    automatic: isAutomatic(t), debtId: t.debt_id,
    paidWith: t.paid_with === "cash" ? ("cash" as const) : ("card" as const),
    cash: t.paid_with === "cash" && t.cash_currency && t.cash_amount ? { currency: t.cash_currency, amount: t.cash_amount } : null,
    tripOverride: t.trip_override,
    note: t.notes,
    categoryIcon: t.categories?.icon ?? null,
  }));
}

async function requireTrip(supabase: Db, tripId: string): Promise<Trip> {
  const trip = await loadTrip(supabase, tripId);
  if (!trip) throw new TripNotFoundError();
  return trip;
}

/**
 * The trip's expenses, newest first: those dated inside it unless taken out
 * by hand, plus any added by hand. Fund-paid expenses are included.
 */
export async function tripTransactions(supabase: Db, tripId: string): Promise<TripTxn[]> {
  return transactionsOf(supabase, await requireTrip(supabase, tripId));
}

/** The same for a trip already loaded, without reading it again. */
function transactionsOf(supabase: Db, trip: Trip): Promise<TripTxn[]> {
  return selectTxns(
    supabase,
    `and(trip_override.is.false,date.gte.${trip.startDate},date.lte.${trip.endDate}),and(trip_override.is.true,trip_id.eq.${trip.id})`,
  );
}

/** Expenses dated inside the trip that were taken out of it by hand (or added to another trip), newest first. */
export async function removedFromTrip(supabase: Db, tripId: string): Promise<TripTxn[]> {
  const trip = await requireTrip(supabase, tripId);
  return selectTxns(
    supabase,
    `and(trip_override.is.true,date.gte.${trip.startDate},date.lte.${trip.endDate},or(trip_id.is.null,trip_id.neq.${trip.id}))`,
  );
}

async function setOverride(supabase: Db, txnId: string, patch: { trip_override: boolean; trip_id: string | null }) {
  if (!isId(txnId)) throw new TransactionNotFoundError();
  const { data, error } = await supabase.from("transactions").update(patch).eq("id", txnId).select("id");
  if (error?.code === "23503") throw new MissingReferenceError();
  if (error) throw error;
  if (data.length === 0) throw new TransactionNotFoundError();
}

/**
 * Overrides the dates for one expense: adds it to trip `tripId`, or (null)
 * takes it out of every trip. Throws TransactionNotFoundError for an expense
 * that isn't the user's and MissingReferenceError for a trip that isn't.
 */
export function setTripOverride(supabase: Db, txnId: string, tripId: string | null): Promise<void> {
  return setOverride(supabase, txnId, { trip_override: true, trip_id: tripId });
}

/** An expense from before a trip that can be ticked to add to it (H4-11). */
export type PaidBeforeChoice = {
  id: string;
  name: string;
  note: string | null;
  date: IsoDate;
  amountPence: number;
  categoryId: string;
  categoryName: string;
  categoryKind: Kind;
  categoryIcon: string | null;
};

/** How many expenses H4-11 offers at most: a year of them is plenty to tick from. */
const PAID_BEFORE_LIMIT = 300;

/**
 * Expenses from the year before the trip starts that its dates don't decide by hand yet, newest first (R139):
 * flights, a stay, insurance… paid ahead and already in the app.
 */
export async function loadPaidBeforeChoices(supabase: Db, tripId: string): Promise<PaidBeforeChoice[]> {
  const trip = await requireTrip(supabase, tripId);
  const yearBefore = `${Number(trip.startDate.slice(0, 4)) - 1}${trip.startDate.slice(4)}`;
  const { data, error } = await supabase
    .from("transactions")
    .select("id, name, notes, date, amount_pence, category_id, categories(name, kind, icon)")
    .eq("trip_override", false)
    .gte("date", yearBefore)
    .lt("date", trip.startDate)
    .order("date", { ascending: false })
    .order("id", { ascending: false })
    .limit(PAID_BEFORE_LIMIT);
  if (error) throw error;
  return data.map((t) => ({
    id: t.id,
    name: t.name,
    note: t.notes,
    date: t.date,
    amountPence: t.amount_pence,
    categoryId: t.category_id,
    categoryName: t.categories?.name ?? "",
    categoryKind: (t.categories?.kind ?? "want") as Kind,
    categoryIcon: t.categories?.icon ?? null,
  }));
}

/**
 * Adds ticked expenses from before the trip to it (R139). Only the user's own, dated before the trip and
 * not already set by hand: anything else is left as it is. They stay in the budget they were paid from.
 */
export async function addPaidBefore(supabase: Db, tripId: string, txnIds: string[]): Promise<number> {
  const trip = await requireTrip(supabase, tripId);
  const ids = txnIds.filter(isId);
  if (ids.length === 0) return 0;
  const { data, error } = await supabase
    .from("transactions")
    .update({ trip_override: true, trip_id: trip.id })
    .in("id", ids)
    .eq("trip_override", false)
    .lt("date", trip.startDate)
    .select("id");
  if (error) throw error;
  return data.length;
}

/** Undo for addPaidBefore: the expenses go back to their dates deciding their trip (none, for these). */
export async function undoPaidBefore(supabase: Db, tripId: string, txnIds: string[]): Promise<number> {
  const trip = await requireTrip(supabase, tripId);
  const ids = txnIds.filter(isId);
  if (ids.length === 0) return 0;
  const { data, error } = await supabase
    .from("transactions")
    .update({ trip_override: false, trip_id: null })
    .in("id", ids)
    .eq("trip_override", true)
    .eq("trip_id", trip.id)
    .lt("date", trip.startDate)
    .select("id");
  if (error) throw error;
  return data.length;
}

/** "Reset to automatic": the expense's date decides its trip again. */
export function resetTripOverride(supabase: Db, txnId: string): Promise<void> {
  return setOverride(supabase, txnId, { trip_override: false, trip_id: null });
}

/**
 * The banner while away (boards T1b/T1c): the trip covering `today`, its day, what's spent and,
 * with a budget, the spending money left and a day. Null when no trip covers today.
 */
export async function loadTripBanner(
  supabase: Db,
  today: IsoDate,
  /** The trip on today, when the caller has it. */
  covering = tripCovering(supabase, today),
): Promise<{ trip: Trip; dayIndex: number; days: number; spentPence: number; leftPence: number | null; perDayPence: number | null } | null> {
  const trip = await covering;
  if (!trip) return null;
  const [txns, plan] = await Promise.all([
    transactionsOf(supabase, trip),
    trip.budgetPence !== null ? loadTripPlan(supabase, trip.id) : Promise.resolve(null),
  ]);
  // A cost's linked expense is in its known costs already (R134): it isn't spending as well.
  const spentPence = tripSpentPence(txns, plan?.costs ?? []);
  const figures = plan ? tripPlan({ budgetPence: trip.budgetPence, costs: plan.costs, start: trip.startDate, end: trip.endDate }, spentPence, today) : null;
  return {
    trip,
    dayIndex: daysBetween(trip.startDate, today) + 1,
    days: daysBetween(trip.startDate, trip.endDate) + 1,
    spentPence,
    leftPence: figures?.leftPence ?? null,
    perDayPence: figures?.perDayPence ?? null,
  };
}

/**
 * "Turn your Taiwan fund into the trip" (board 2e), as one database step: the fund becomes the
 * trip's money; `transactionIds` (the trip's expenses chosen to move) are paid from it, cash ones
 * by moving the withdrawals their cash came from; `alreadyPaid` become booked costs. A trip with
 * no budget gets what the fund holds now plus those costs.
 */
export async function convertFundToTrip(
  supabase: Db,
  input: { fundId: string; tripId: string; transactionIds: string[]; alreadyPaid: { name: string; amountPence: number }[] },
  today: IsoDate,
): Promise<void> {
  const fund = (await loadSavingView(supabase, today)).funds.find((f) => f.id === input.fundId);
  if (!fund) throw new TripNotFoundError();
  const budgetPence = Math.max(1, fund.balancePence + input.alreadyPaid.reduce((sum, c) => sum + c.amountPence, 0));
  const { error } = await supabase.rpc("convert_fund_to_trip", {
    p_fund_id: input.fundId,
    p_trip_id: input.tripId,
    p_transaction_ids: input.transactionIds,
    p_already_paid: input.alreadyPaid.map((c) => ({ name: c.name, amount: c.amountPence })),
    p_budget_pence: budgetPence,
  });
  if (error?.code === "P0002") throw new TripNotFoundError();
  if (error) throw error;
}

/** Words in an expense's name that suggest it was paid ahead for a trip. */
const PAID_AHEAD = ["flight", "airline", "airways", "eva air", "hotel", "hostel", "airbnb", "booking.com", "visa", "esim", "insurance", "機票", "飯店"];

/**
 * Trips a fund could become the money of (no money yet), each with what could move into it: its
 * own expenses not paid from a fund and not recurring (rent at home on trip dates stays), and up
 * to 20 expenses from the year before it that look paid ahead (flights, a stay…).
 */
export async function loadConvertibleTrips(supabase: Db) {
  const trips = (await listTrips(supabase)).filter((t) => t.fundId === null);
  return Promise.all(
    trips.map(async (trip) => {
      const own = (await tripTransactions(supabase, trip.id)).filter((t) => t.fundId === null);
      const recurring = own.length
        ? await supabase.from("transactions").select("id").in("id", own.map((t) => t.id)).not("recurring_rule_id", "is", null)
        : { data: [], error: null };
      if (recurring.error) throw recurring.error;
      const skip = new Set((recurring.data ?? []).map((r) => r.id));
      const spent = own.filter((t) => !skip.has(t.id));
      const yearBefore = `${Number(trip.startDate.slice(0, 4)) - 1}${trip.startDate.slice(4)}`;
      const ahead = await supabase
        .from("transactions")
        .select("id, name, date, amount_pence")
        .is("fund_id", null)
        .eq("paid_with", "card")
        .gte("date", yearBefore)
        .lt("date", trip.startDate)
        .or(PAID_AHEAD.map((w) => `name.ilike.%${w}%`).join(","))
        .order("date", { ascending: false })
        .limit(20);
      if (ahead.error) throw ahead.error;
      return {
        id: trip.id,
        name: trip.name,
        flag: trip.flag,
        startDate: trip.startDate,
        endDate: trip.endDate,
        spent: { ids: spent.map((t) => t.id), totalPence: spent.reduce((sum, t) => sum + t.amountPence, 0) },
        before: ahead.data.map((t) => ({ id: t.id, name: t.name, date: t.date, amountPence: t.amount_pence })),
      };
    }),
  );
}
