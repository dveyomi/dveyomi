import { afterEach, describe, expect, it } from "vitest";
import { createSignedInUser, deleteUser, type TestUser } from "@/db/testClients";
import { addPaidBefore, createTrip, loadPaidBeforeChoices, tripTransactions, undoPaidBefore } from "./trips";
import type { Db } from "./types";

const users: TestUser[] = [];
afterEach(async () => {
  await Promise.all(users.splice(0).map((u) => deleteUser(u)));
});
const db = (u: TestUser) => u.client as unknown as Db;
const TAIWAN = { name: "Taiwan", place: "Taipei", startDate: "2026-12-04", endDate: "2026-12-20" };

/** Flights and a hostel paid before Taiwan (4–20 Dec), one from the year before, one too old, and one on the trip. */
async function seed() {
  const u = await createSignedInUser("paid-before");
  users.push(u);
  const cats = await u.client.from("categories").insert([{ name: "Transport", kind: "need" }, { name: "Holiday", kind: "want" }]).select("id, name");
  if (cats.error) throw cats.error;
  const cat = (name: string) => cats.data.find((c) => c.name === name)!.id;
  const rows = [
    { name: "EVA Air", notes: "London–Taipei", amount_pence: 68900, date: "2026-11-02", category_id: cat("Transport") },
    { name: "Booking.com", notes: "Taipei hostel", amount_pence: 41200, date: "2026-11-20", category_id: cat("Holiday") },
    { name: "Travel insurance", amount_pence: 3000, date: "2026-01-10", category_id: cat("Holiday") },
    { name: "Old ferry", amount_pence: 2000, date: "2025-11-01", category_id: cat("Transport") },
    { name: "Night market", amount_pence: 1250, date: "2026-12-05", category_id: cat("Holiday") },
  ];
  const txns = await u.client.from("transactions").insert(rows).select("id, name");
  if (txns.error) throw txns.error;
  const txn = (name: string) => txns.data.find((t) => t.name === name)!.id;
  return { u, txn, tripId: await createTrip(db(u), TAIWAN) };
}

describe("Paid before the trip (R139, H4-11)", () => {
  it("offers expenses from the year before the trip starts, newest first, with their note and category", async () => {
    const { u, tripId } = await seed();
    const choices = await loadPaidBeforeChoices(db(u), tripId);
    expect(choices.map((c) => c.name)).toEqual(["Booking.com", "EVA Air", "Travel insurance"]);
    expect(choices[1]).toMatchObject({ note: "London–Taipei", date: "2026-11-02", amountPence: 68900, categoryName: "Transport" });
  });

  it("adding puts them on the trip, whatever their date, and they're no longer offered; Undo puts them back", async () => {
    const { u, txn, tripId } = await seed();
    await addPaidBefore(db(u), tripId, [txn("EVA Air"), txn("Booking.com")]);
    expect((await tripTransactions(db(u), tripId)).map((t) => t.name).sort()).toEqual(["Booking.com", "EVA Air", "Night market"]);
    expect((await loadPaidBeforeChoices(db(u), tripId)).map((c) => c.name)).toEqual(["Travel insurance"]);

    await undoPaidBefore(db(u), tripId, [txn("EVA Air"), txn("Booking.com")]);
    expect((await tripTransactions(db(u), tripId)).map((t) => t.name)).toEqual(["Night market"]);
    const back = await u.client.from("transactions").select("trip_id, trip_override").eq("id", txn("EVA Air")).single();
    expect(back.data).toEqual({ trip_id: null, trip_override: false });
  });

  it("adds only expenses dated before the trip; one dated on it, or another person's, is left as it is", async () => {
    const { u, txn, tripId } = await seed();
    const other = await seed();
    await addPaidBefore(db(u), tripId, [txn("Night market"), other.txn("EVA Air"), txn("EVA Air")]);
    const night = await u.client.from("transactions").select("trip_override").eq("id", txn("Night market")).single();
    expect(night.data).toEqual({ trip_override: false });
    const theirs = await other.u.client.from("transactions").select("trip_override").eq("id", other.txn("EVA Air")).single();
    expect(theirs.data).toEqual({ trip_override: false });
    expect((await tripTransactions(db(u), tripId)).map((t) => t.name).sort()).toEqual(["EVA Air", "Night market"]);
  });
});
