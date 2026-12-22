import { afterEach, describe, expect, it } from "vitest";
import { createSignedInUser, deleteUser, type TestUser } from "@/db/testClients";
import { datesFrom } from "@/db/testDates";
import { addDays } from "@/lib/calc";
import { loadSavingView } from "./funds";
import { addTripCost, addTripStop, loadTripBanner, createTrip, deleteTrip, deleteTripCost, moveTripLeftover, loadTrip, loadTripPlan, TripOverlapError, updateTrip, updateTripCost } from "./trips";
import type { Db } from "./types";

const users: TestUser[] = [];
afterEach(async () => {
  await Promise.all(users.splice(0).map((u) => deleteUser(u)));
});
const db = (u: TestUser) => u.client as unknown as Db;

async function signIn(): Promise<TestUser> {
  const u = await createSignedInUser("tripplans");
  users.push(u);
  const { error } = await u.client.from("profiles").update({ budget_start_day: 1 }).eq("user_id", u.id);
  if (error) throw error;
  return u;
}

const JAPAN = { name: "Japan", place: null, startDate: "2027-04-04", endDate: "2027-04-18", flag: "🇯🇵" };

describe("planned trips (0019)", () => {
  it("a trip with no budget has no money of its own", async () => {
    const u = await signIn();
    const id = await createTrip(db(u), JAPAN);
    expect(await loadTrip(db(u), id)).toMatchObject({ flag: "🇯🇵", budgetPence: null, fundId: null });
  });

  it("a budget gives the trip its own money (a trip fund) and keeps its known costs", async () => {
    const u = await signIn();
    const id = await createTrip(db(u), { ...JAPAN, budgetPence: 200000, costs: [{ name: "Flights", plannedPence: 60000, paidPence: null, booked: false }] });
    const trip = (await loadTrip(db(u), id))!;
    expect(trip.budgetPence).toBe(200000);
    const funds = (await loadSavingView(db(u), "2027-01-10")).funds;
    expect(funds).toEqual([expect.objectContaining({ id: trip.fundId, name: "Japan", kind: "trip", targetPence: 200000, targetDate: "2027-04-04" })]);
    const plan = await loadTripPlan(db(u), id);
    expect(plan.costs).toEqual([expect.objectContaining({ name: "Flights", plannedPence: 60000, paidPence: null, booked: false })]);
  });

  it("names the trip's money apart from a fund that already has the name", async () => {
    const u = await signIn();
    await u.client.from("funds").insert({ name: "Japan" });
    const id = await createTrip(db(u), { ...JAPAN, budgetPence: 200000 });
    const trip = (await loadTrip(db(u), id))!;
    const { data } = await u.client.from("funds").select("name").eq("id", trip.fundId!).single();
    expect(data!.name).toBe("Japan trip");
  });

  it("books a cost, edits and deletes it", async () => {
    const u = await signIn();
    const id = await createTrip(db(u), { ...JAPAN, budgetPence: 200000 });
    const costId = await addTripCost(db(u), id, { name: "Flights", plannedPence: 60000, paidPence: null, booked: false });
    await updateTripCost(db(u), costId, { name: "Flights", plannedPence: 60000, paidPence: 50000, booked: true });
    expect((await loadTripPlan(db(u), id)).costs[0]).toMatchObject({ paidPence: 50000, booked: true });
    await deleteTripCost(db(u), costId);
    expect((await loadTripPlan(db(u), id)).costs).toEqual([]);
  });

  it("adding a budget later gives it money; taking it away keeps the money", async () => {
    const u = await signIn();
    const id = await createTrip(db(u), JAPAN);
    await updateTrip(db(u), id, { ...JAPAN, budgetPence: 150000 });
    const withMoney = (await loadTrip(db(u), id))!;
    expect(withMoney.fundId).not.toBeNull();
    await updateTrip(db(u), id, { ...JAPAN, budgetPence: null });
    expect(await loadTrip(db(u), id)).toMatchObject({ budgetPence: null, fundId: withMoney.fundId });
  });

  it("remembers the day a budget was set, for the saving pace, and forgets it when the budget goes (0040)", async () => {
    const u = await signIn();
    const id = await createTrip(db(u), JAPAN);
    expect((await loadTrip(db(u), id))!.budgetSetOn).toBeNull();
    await updateTrip(db(u), id, { ...JAPAN, budgetPence: 150000 });
    const today = new Date().toISOString().slice(0, 10);
    expect((await loadTrip(db(u), id))!.budgetSetOn).toBe(today);
    await updateTrip(db(u), id, { ...JAPAN, budgetPence: null });
    expect((await loadTrip(db(u), id))!.budgetSetOn).toBeNull();
  });

  it("keeps stops in date order", async () => {
    const u = await signIn();
    const id = await createTrip(db(u), { ...JAPAN, name: "Southeast Asia", flag: null });
    await addTripStop(db(u), id, { place: "Chiang Mai", flag: "🇹🇭", startDate: "2027-04-10", endDate: "2027-04-18" });
    await addTripStop(db(u), id, { place: "Bangkok", flag: "🇹🇭", startDate: "2027-04-04", endDate: "2027-04-09" });
    expect((await loadTripPlan(db(u), id)).stops.map((s) => s.place)).toEqual(["Bangkok", "Chiang Mai"]);
  });

  it("a stop starting inside an earlier one ends that one the day before (H3-17)", async () => {
    const u = await signIn();
    const id = await createTrip(db(u), { ...JAPAN, name: "Thailand", flag: null });
    const trip = (await loadTrip(db(u), id))!;
    await addTripStop(db(u), id, { place: "Chiang Mai", flag: "🇹🇭", startDate: trip.startDate, endDate: trip.endDate });
    const pai = addDays(trip.startDate, 5);
    await addTripStop(db(u), id, { place: "Pai", flag: "🇹🇭", startDate: pai, endDate: trip.endDate });
    const stops = (await loadTripPlan(db(u), id)).stops;
    expect(stops.map((s) => [s.place, s.endDate])).toEqual([
      ["Chiang Mai", addDays(pai, -1)],
      ["Pai", trip.endDate],
    ]);
  });

  it("a stop outside the trip's dates makes the trip longer", async () => {
    const u = await signIn();
    const id = await createTrip(db(u), { ...JAPAN, name: "Long way round", flag: null });
    const trip = (await loadTrip(db(u), id))!;
    await addTripStop(db(u), id, { place: "Before", flag: null, startDate: "2027-03-30", endDate: trip.startDate });
    await addTripStop(db(u), id, { place: "After", flag: null, startDate: trip.endDate, endDate: "2027-05-30" });
    const longer = (await loadTrip(db(u), id))!;
    expect([longer.startDate, longer.endDate]).toEqual(["2027-03-30", "2027-05-30"]);
  });

  it("a stop that would make the trip overlap another trip is refused", async () => {
    const u = await signIn();
    const id = await createTrip(db(u), { ...JAPAN, name: "First", flag: null });
    const trip = (await loadTrip(db(u), id))!;
    await createTrip(db(u), { ...JAPAN, name: "Second", flag: null, startDate: "2027-06-01", endDate: "2027-06-10" });
    await expect(addTripStop(db(u), id, { place: "Too far", flag: null, startDate: trip.endDate, endDate: "2027-06-05" })).rejects.toBeInstanceOf(TripOverlapError);
    expect((await loadTripPlan(db(u), id)).stops).toEqual([]);
  });

  it("deleting a trip keeps its money", async () => {
    const u = await signIn();
    const id = await createTrip(db(u), { ...JAPAN, budgetPence: 200000 });
    const fundId = (await loadTrip(db(u), id))!.fundId;
    await deleteTrip(db(u), id);
    expect((await loadSavingView(db(u), "2027-01-10")).funds.map((f) => f.id)).toEqual([fundId]);
  });

  it("after the trip, moves what is left into another fund once", async () => {
    const u = await signIn();
    const at = datesFrom("2026-12-22");
    const id = await createTrip(db(u), { ...JAPAN, startDate: at("2026-12-01"), endDate: at("2026-12-21"), budgetPence: 200000 });
    const trip = (await loadTrip(db(u), id))!;
    const { data: savings } = await u.client.from("funds").insert({ name: "Savings" }).select("id").single();
    await u.client.from("fund_movements").insert({ fund_id: trip.fundId!, date: at("2026-11-01"), kind: "contribution", amount_pence: 5000 });
    await moveTripLeftover(db(u), id, savings!.id, at("2026-12-22"));
    const funds = (await loadSavingView(db(u), at("2026-12-22"))).funds;
    expect(funds.find((f) => f.id === savings!.id)!.balancePence).toBe(5000);
    expect(funds.find((f) => f.id === trip.fundId)!.balancePence).toBe(0);
    expect((await loadTrip(db(u), id))!.leftoverHandledAt).not.toBeNull();
  });

  it("the banner while away: the day, and the spending money left and a day", async () => {
    const u = await signIn();
    expect(await loadTripBanner(db(u), "2027-04-10")).toBeNull();
    await createTrip(db(u), { ...JAPAN, budgetPence: 200000, costs: [{ name: "Flights", plannedPence: 60000, paidPence: 50000, booked: true }] });
    expect(await loadTripBanner(db(u), "2027-04-10")).toMatchObject({
      trip: { name: "Japan", flag: "🇯🇵" }, dayIndex: 7, days: 15, spentPence: 0, leftPence: 150000, perDayPence: 16666,
    });
    expect(await loadTripBanner(db(u), "2027-04-19")).toBeNull();
  });
});
