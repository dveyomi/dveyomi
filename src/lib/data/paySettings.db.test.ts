import { afterEach, describe, expect, it } from "vitest";
import { createSignedInUser, deleteUser, type TestUser } from "@/db/testClients";
import { loadPayContext } from "./payday";
import { setPaySettings } from "./profile";

// I6 (Budget dates) saves the whole of a user's pay settings at once: the profile's columns and the
// months paid on a different day, which replace the ones before.

let user: TestUser | undefined;
afterEach(async () => {
  await deleteUser(user);
  user = undefined;
});

describe("setPaySettings", () => {
  it("saves the schedule, rule and region, and replaces the months paid on another day", async () => {
    user = await createSignedInUser("pay-settings");
    expect((await user.client.from("payday_overrides").insert([{ month: 12, day: 20 }, { month: 3, day: 1 }])).error).toBeNull();
    await setPaySettings(user.client, user.id, {
      schedule: "monthly_date",
      startDay: 24,
      anchor: null,
      nonworking: "after",
      region: "scotland",
      overrides: { 12: 18, 8: 22 },
    });
    const { pay } = await loadPayContext(user.client);
    expect(pay).toEqual({ schedule: "monthly_date", startDay: 24, anchor: null, nonworking: "after", region: "scotland", overrides: { 12: 18, 8: 22 } });
  });

  it("every 4 weeks keeps its anchor; going back to a date each month clears it", async () => {
    user = await createSignedInUser("pay-settings");
    const four = { schedule: "every_4_weeks" as const, startDay: 24, anchor: "2026-12-24", nonworking: "before" as const, region: "england-and-wales" as const, overrides: {} };
    await setPaySettings(user.client, user.id, four);
    expect((await loadPayContext(user.client)).pay).toMatchObject({ schedule: "every_4_weeks", anchor: "2026-12-24" });
    await setPaySettings(user.client, user.id, { ...four, schedule: "monthly_date", anchor: null });
    expect((await loadPayContext(user.client)).pay).toMatchObject({ schedule: "monthly_date", anchor: null });
  });

  it("never touches another user's months", async () => {
    user = await createSignedInUser("pay-settings");
    const other = await createSignedInUser("pay-settings-other");
    try {
      expect((await other.client.from("payday_overrides").insert({ month: 12, day: 20 })).error).toBeNull();
      await setPaySettings(user.client, user.id, { schedule: "monthly_date", startDay: 1, anchor: null, nonworking: "before", region: null, overrides: {} });
      expect((await loadPayContext(other.client)).pay.overrides).toEqual({ 12: 20 });
    } finally {
      await deleteUser(other);
    }
  });
});
