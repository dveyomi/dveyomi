import { afterEach, describe, expect, it } from "vitest";
import { createSignedInUser, deleteUser, type TestUser } from "@/db/testClients";
import { addDays } from "@/lib/calc";
import { realToday } from "@/db/testDates";
import { loadSettingsHome } from "./profile";

let user: TestUser | undefined;
afterEach(async () => {
  await deleteUser(user);
  user = undefined;
});

describe("loadSettingsHome (I1)", () => {
  it("reads the pay settings, region, and counts running recurring payments and every trip", async () => {
    user = await createSignedInUser("settings-home");
    const today = realToday();
    const { data: cat, error } = await user.client.from("categories").insert({ name: "Bills", kind: "need" }).select("id").single();
    if (error) throw error;
    const rule = (name: string, end: string | null) => ({ name, category_id: cat.id, frequency: "monthly", anchor_date: addDays(today, -40), end_date: end });
    expect((await user.client.from("recurring_rules").insert([rule("Netflix", null), rule("Gym", addDays(today, 10)), rule("Old phone", addDays(today, -1))])).error).toBeNull();
    const trip = (name: string, start: string) => ({ name, start_date: start, end_date: addDays(start, 5) });
    expect((await user.client.from("trips").insert([trip("Paris", addDays(today, -100)), trip("Rome", addDays(today, 30))])).error).toBeNull();
    const view = await loadSettingsHome(user.client, today);
    expect(view).toMatchObject({ timezone: "Europe/London", language: "en-GB", currency: "GBP", recurringCount: 2, tripCount: 2 });
    expect(view.pay).toMatchObject({ schedule: "monthly_date", nonworking: "before" });
  });
});
