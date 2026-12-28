import { afterEach, describe, expect, it } from "vitest";
import { admin, createSignedInUser, deleteUser, type TestUser } from "@/db/testClients";
import { realToday } from "@/db/testDates";
import { addTripCost, bookTripCost, createTrip, loadTripBanner, loadTripPlan, markTripCostPaid, TripCostLinkedError, TripNotFoundError, updateTripCost } from "./trips";
import type { Db } from "./types";

// R134 · A booked trip cost and its expense are one thing (FX3, Review Focus 4): marking a cost paid
// adds the expense, paid from the trip's money, or links the one already logged; a cost with a
// linked expense is counted once in the trip's Left.

const users: TestUser[] = [];
afterEach(async () => {
  await Promise.all(users.splice(0).map((u) => deleteUser(u)));
});
const db = (u: TestUser) => u.client as unknown as Db;

async function signIn(): Promise<TestUser> {
  const u = await createSignedInUser("tripcost");
  users.push(u);
  return u;
}

const JAPAN = { name: "Japan", place: null, startDate: "2027-04-04", endDate: "2027-04-18", flag: "🇯🇵" };
const ON_THE_TRIP = "2027-04-05";

async function setUp() {
  const u = await signIn();
  const { data: cat, error } = await u.client.from("categories").insert({ name: "Transport", kind: "need" }).select("id").single();
  if (error) throw error;
  const tripId = await createTrip(db(u), { ...JAPAN, budgetPence: 200000 });
  const costId = await addTripCost(db(u), tripId, { name: "Flights", plannedPence: 52000, paidPence: null, booked: false });
  // £12 of ramen on the trip.
  await u.client.from("transactions").insert({ name: "Ramen", amount_pence: 1200, date: ON_THE_TRIP, category_id: cat.id });
  return { u, tripId, costId, categoryId: cat.id as string };
}

describe("markTripCostPaid", () => {
  it("adds the expense from the trip's money, links it, and counts £500 once in the trip's Left", async () => {
    const { u, tripId, costId, categoryId } = await setUp();
    const txnId = await markTripCostPaid(db(u), costId, { add: { amountPence: 50000, date: "2027-01-10", categoryId } });
    const plan = await loadTripPlan(db(u), tripId);
    expect(plan.costs[0]).toMatchObject({ booked: true, paidPence: 50000, transactionId: txnId });
    const { data: txn } = await admin.from("transactions").select("name, amount_pence, date, fund_id, trip_id, trip_override").eq("id", txnId).single();
    const { data: trip } = await admin.from("trips").select("fund_id").eq("id", tripId).single();
    expect(txn).toEqual({ name: "Flights", amount_pence: 50000, date: "2027-01-10", fund_id: trip!.fund_id, trip_id: tripId, trip_override: true });
    const banner = (await loadTripBanner(db(u), ON_THE_TRIP))!;
    // Spent shows the trip's spending; Left takes the £500 flight off once.
    expect(banner.spentPence).toBe(1200);
    expect(banner.leftPence).toBe(200000 - 50000 - 1200);
  });

  it("links an expense already logged, at its own amount, and counts it once", async () => {
    const { u, tripId, costId, categoryId } = await setUp();
    const { data: logged } = await u.client
      .from("transactions")
      .insert({ name: "EVA Air", amount_pence: 50000, date: "2027-01-10", category_id: categoryId })
      .select("id")
      .single();
    await markTripCostPaid(db(u), costId, { link: logged!.id });
    expect((await loadTripPlan(db(u), tripId)).costs[0]).toMatchObject({ booked: true, paidPence: 50000, transactionId: logged!.id });
    // The logged expense is left as it was (its date, its money); it counts once.
    const banner = (await loadTripBanner(db(u), ON_THE_TRIP))!;
    expect(banner.leftPence).toBe(200000 - 50000 - 1200);
    // An expense edited later: the cost follows it.
    await u.client.from("transactions").update({ amount_pence: 51000 }).eq("id", logged!.id);
    expect((await loadTripPlan(db(u), tripId)).costs[0].paidPence).toBe(51000);
    expect((await loadTripBanner(db(u), ON_THE_TRIP))!.leftPence).toBe(200000 - 51000 - 1200);
  });

  it("one expense pays one cost", async () => {
    const { u, tripId, costId, categoryId } = await setUp();
    const txnId = await markTripCostPaid(db(u), costId, { add: { amountPence: 50000, date: "2027-01-10", categoryId } });
    const other = await addTripCost(db(u), tripId, { name: "Hotel", plannedPence: 40000, paidPence: null, booked: false });
    await expect(markTripCostPaid(db(u), other, { link: txnId })).rejects.toBeInstanceOf(TripCostLinkedError);
    // A cost already paid isn't paid again.
    await expect(markTripCostPaid(db(u), costId, { add: { amountPence: 1, date: "2027-01-10", categoryId } })).rejects.toBeInstanceOf(TripCostLinkedError);
    const { count } = await admin.from("transactions").select("id", { count: "exact", head: true }).eq("name", "Flights").eq("user_id", u.id);
    expect(count).toBe(1);
  });

  it("deleting the expense leaves the cost booked at its price, now unlinked", async () => {
    const { u, tripId, costId, categoryId } = await setUp();
    const txnId = await markTripCostPaid(db(u), costId, { add: { amountPence: 50000, date: "2027-01-10", categoryId } });
    await u.client.from("transactions").delete().eq("id", txnId);
    expect((await loadTripPlan(db(u), tripId)).costs[0]).toMatchObject({ booked: true, paidPence: 50000, transactionId: null });
  });

  it("un-booking a paid cost unlinks its expense, which counts as spending again", async () => {
    const { u, tripId, costId, categoryId } = await setUp();
    const txnId = await markTripCostPaid(db(u), costId, { add: { amountPence: 50000, date: "2027-01-10", categoryId } });
    await updateTripCost(db(u), costId, { name: "Flights", plannedPence: 52000, paidPence: null, booked: false });
    expect((await loadTripPlan(db(u), tripId)).costs[0]).toMatchObject({ booked: false, transactionId: null });
    const { data: txn } = await admin.from("transactions").select("id").eq("id", txnId).single();
    expect(txn).not.toBeNull();
    // The £520 estimate is still to pay, and the £500 expense is spent: neither is lost.
    const banner = (await loadTripBanner(db(u), ON_THE_TRIP))!;
    expect(banner.spentPence).toBe(51200);
    expect(banner.leftPence).toBe(200000 - 52000 - 51200);
  });

  it("another user's cost or expense is refused", async () => {
    const { u, costId, categoryId } = await setUp();
    const b = await signIn();
    await expect(markTripCostPaid(db(b), costId, { add: { amountPence: 1, date: "2027-01-10", categoryId } })).rejects.toBeInstanceOf(TripNotFoundError);
    const { data: mine } = await b.client.from("categories").insert({ name: "Transport", kind: "need" }).select("id").single();
    const { data: theirs } = await b.client.from("transactions").insert({ name: "x", amount_pence: 1, date: "2027-01-10", category_id: mine!.id }).select("id").single();
    await expect(markTripCostPaid(db(u), costId, { link: theirs!.id })).rejects.toBeInstanceOf(TripNotFoundError);
    // The foreign key refuses a direct write too.
    const direct = await u.client.from("trip_costs").update({ transaction_id: theirs!.id }).eq("id", costId);
    expect(direct.error?.code).toBe("23503");
  });
});

describe("bookTripCost (H1-12 on a saved trip, FX3)", () => {
  it("with nothing logged for it, adds the expense at the real price, today, in a travel category, and links it", async () => {
    const { u, tripId, costId, categoryId } = await setUp();
    const today = realToday();
    const txnId = await bookTripCost(db(u), costId, 50000, today);
    expect((await loadTripPlan(db(u), tripId)).costs[0]).toMatchObject({ booked: true, paidPence: 50000, transactionId: txnId });
    const { data: txn } = await admin.from("transactions").select("amount_pence, date, category_id").eq("id", txnId).single();
    expect(txn).toEqual({ amount_pence: 50000, date: today, category_id: categoryId });
  });

  it("links the trip's own expense of that amount and type when there is one (logged first, R29), adding nothing", async () => {
    const { u, tripId, costId, categoryId } = await setUp();
    const { data: logged } = await u.client
      .from("transactions")
      .insert({ name: "EVA Air flight", amount_pence: 50000, date: "2027-01-10", category_id: categoryId, trip_id: tripId, trip_override: true })
      .select("id")
      .single();
    const txnId = await bookTripCost(db(u), costId, 50000, realToday());
    expect(txnId).toBe(logged!.id);
    const { count } = await admin.from("transactions").select("id", { count: "exact", head: true }).eq("user_id", u.id);
    expect(count).toBe(2);
  });

  it("never links an expense of another type: a £500 hotel doesn't pay a £500 flight", async () => {
    const { u, tripId, costId, categoryId } = await setUp();
    const { data: hotel } = await u.client
      .from("transactions")
      .insert({ name: "Hotel Gracery", amount_pence: 50000, date: "2027-01-10", category_id: categoryId, trip_id: tripId, trip_override: true })
      .select("id")
      .single();
    const txnId = await bookTripCost(db(u), costId, 50000, realToday());
    expect(txnId).not.toBe(hotel!.id);
    const { count } = await admin.from("transactions").select("id", { count: "exact", head: true }).eq("user_id", u.id);
    expect(count).toBe(3);
  });

  it("links the expense the person picked, whatever its name", async () => {
    const { u, tripId, costId, categoryId } = await setUp();
    const { data: picked } = await u.client
      .from("transactions")
      .insert({ name: "EVA Air", amount_pence: 49000, date: "2027-01-10", category_id: categoryId, trip_id: tripId, trip_override: true })
      .select("id")
      .single();
    expect(await bookTripCost(db(u), costId, 49000, realToday(), picked!.id)).toBe(picked!.id);
  });

  it("adds the new expense to a category called Travel, never to one that merely sounds like it (Transport)", async () => {
    const { u, costId } = await setUp();
    const travel = await u.client.from("categories").insert({ name: "Travel", kind: "want" }).select("id").single();
    const txnId = await bookTripCost(db(u), costId, 50000, realToday());
    expect((await admin.from("transactions").select("category_id").eq("id", txnId).single()).data!.category_id).toBe(travel.data!.id);
  });

  it("with no Travel category, uses the trip's most-used one, not Transport by its name", async () => {
    const u = await signIn();
    await u.client.from("categories").insert({ name: "Transport", kind: "need" });
    const eating = await u.client.from("categories").insert({ name: "Eating out", kind: "want" }).select("id").single();
    const tripId = await createTrip(db(u), { ...JAPAN, budgetPence: 200000 });
    const costId = await addTripCost(db(u), tripId, { name: "Flights", plannedPence: 52000, paidPence: null, booked: false });
    await u.client.from("transactions").insert({ name: "Ramen", amount_pence: 1200, date: ON_THE_TRIP, category_id: eating.data!.id });
    const txnId = await bookTripCost(db(u), costId, 50000, realToday());
    expect((await admin.from("transactions").select("category_id").eq("id", txnId).single()).data!.category_id).toBe(eating.data!.id);
  });
});
