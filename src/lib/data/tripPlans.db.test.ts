import { afterEach, describe, expect, it } from "vitest";
import { createSignedInUser, deleteUser, type TestUser } from "@/db/testClients";
import { datesFrom, realToday } from "@/db/testDates";
import { addDays } from "@/lib/calc";
import { loadSavingView } from "./funds";
import { addTripCost, addTripStop, StopOverlapError, loadTripBanner, createTrip, deleteTrip, deleteTripCost, moveTripLeftover, loadTrip, loadTripPlan, TripOverlapError, updateTrip, updateTripCost } from "./trips";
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
    expect((await loadTrip(db(u), id))!.budgetSetOn).toBe(realToday());
    await updateTrip(db(u), id, { ...JAPAN, budgetPence: null });
    expect((await loadTrip(db(u), id))!.budgetSetOn).toBeNull();
  });

  it("a new trip's stops are added with it, in date order (H3-15)", async () => {
    const u = await signIn();
    const id = await createTrip(db(u), {
      ...JAPAN,
      name: "Thailand",
      flag: null,
      stops: [
        { place: "Chiang Mai", flag: "🇹🇭", startDate: "2027-04-10", endDate: "2027-04-18" },
        { place: "Bangkok", flag: "🇹🇭", startDate: "2027-04-04", endDate: "2027-04-09" },
      ],
    });
    expect((await loadTripPlan(db(u), id)).stops.map((s) => [s.place, s.startDate, s.endDate])).toEqual([
      ["Bangkok", "2027-04-04", "2027-04-09"],
      ["Chiang Mai", "2027-04-10", "2027-04-18"],
    ]);
  });

  it("a new trip that fails leaves no pot behind: its money goes with it", async () => {
    const u = await signIn();
    await createTrip(db(u), { ...JAPAN, name: "Lisbon", flag: null, startDate: "2027-05-01", endDate: "2027-05-05" });
    await expect(
      createTrip(db(u), {
        ...JAPAN,
        name: "Thailand",
        flag: null,
        budgetPence: 200000,
        // A stop running into Lisbon's dates makes the trip overlap Lisbon, so Create fails.
        stops: [{ place: "Bangkok", flag: "🇹🇭", startDate: JAPAN.startDate, endDate: "2027-05-02" }],
      }),
    ).rejects.toThrow();
    const { data: trips } = await db(u).from("trips").select("name");
    expect(trips!.map((t) => t.name)).toEqual(["Lisbon"]);
    const { data: funds } = await db(u).from("funds").select("name").eq("name", "Thailand");
    expect(funds).toEqual([]);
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

  describe("stops never share days", () => {
    async function chiangMai(u: TestUser) {
      const id = await createTrip(db(u), { ...JAPAN, name: "Thailand", flag: null });
      const trip = (await loadTrip(db(u), id))!;
      // Chiang Mai from day 3 to day 10 of the trip.
      await addTripStop(db(u), id, { place: "Chiang Mai", flag: "🇹🇭", startDate: addDays(trip.startDate, 2), endDate: addDays(trip.startDate, 9) });
      const before = (await loadTripPlan(db(u), id)).stops;
      return { id, trip, before };
    }
    const refuses = async (u: TestUser, id: string, start: string, end: string) => {
      const added = addTripStop(db(u), id, { place: "Bangkok", flag: "🇹🇭", startDate: start, endDate: end });
      await expect(added).rejects.toBeInstanceOf(StopOverlapError);
      await expect(added).rejects.toMatchObject({ place: "Chiang Mai" });
    };

    it("refuses a stop that covers a whole earlier stop, and changes nothing", async () => {
      const u = await signIn();
      const { id, trip, before } = await chiangMai(u);
      await refuses(u, id, trip.startDate, addDays(trip.startDate, 12));
      expect((await loadTripPlan(db(u), id)).stops).toEqual(before);
    });

    it("refuses a stop that ends inside a later one", async () => {
      const u = await signIn();
      const { id, trip, before } = await chiangMai(u);
      await refuses(u, id, trip.startDate, addDays(trip.startDate, 4));
      expect((await loadTripPlan(db(u), id)).stops).toEqual(before);
    });

    it("refuses a side trip inside a stop rather than losing the stop's last days", async () => {
      const u = await signIn();
      const { id, trip, before } = await chiangMai(u);
      await refuses(u, id, addDays(trip.startDate, 4), addDays(trip.startDate, 6));
      expect((await loadTripPlan(db(u), id)).stops).toEqual(before);
    });

    it("a stop starting inside one and running past its end ends that one the day before", async () => {
      const u = await signIn();
      const { id, trip } = await chiangMai(u);
      await addTripStop(db(u), id, { place: "Pai", flag: "🇹🇭", startDate: addDays(trip.startDate, 6), endDate: addDays(trip.startDate, 12) });
      expect((await loadTripPlan(db(u), id)).stops.map((s) => [s.place, s.startDate, s.endDate])).toEqual([
        ["Chiang Mai", addDays(trip.startDate, 2), addDays(trip.startDate, 5)],
        ["Pai", addDays(trip.startDate, 6), addDays(trip.startDate, 12)],
      ]);
    });

    it("a stop starting the day the other starts replaces none of it: refused", async () => {
      const u = await signIn();
      const { id, trip } = await chiangMai(u);
      await refuses(u, id, addDays(trip.startDate, 2), addDays(trip.startDate, 12));
    });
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

  it("deleting a trip keeps its money, as an ordinary saving pot that can become a trip again (H4-7)", async () => {
    const u = await signIn();
    const id = await createTrip(db(u), { ...JAPAN, budgetPence: 200000 });
    const fundId = (await loadTrip(db(u), id))!.fundId;
    await deleteTrip(db(u), id);
    expect((await loadSavingView(db(u), "2027-01-10")).funds.map((f) => [f.id, f.kind])).toEqual([[fundId, "saving"]]);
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
