import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { admin, createSignedInUser, deleteUser, signedOutClient, type TestUser } from "@/db/testClients";

// Migration 0029: how you're paid (R122). Profile columns, months paid on a different day
// (payday_overrides, the owner's only) and GOV.UK's bank holidays (bank_holidays: everyone signed
// in reads them, only the server's job writes them).

let a: TestUser;
let b: TestUser;

beforeAll(async () => {
  a = await createSignedInUser("pay-a");
  b = await createSignedInUser("pay-b");
});

afterAll(async () => {
  await deleteUser(a);
  await deleteUser(b);
});

describe("profiles: pay settings", () => {
  // R122's 'before' for everyone (David, 21 Dec: "Everyone at release"); stored budgets keep their dates.
  it("a new profile is paid on a date each month, moved back off weekends and England and Wales's bank holidays", async () => {
    const { data, error } = await a.client.from("profiles").select("pay_schedule, pay_anchor, nonworking_rule, holiday_region").single();
    expect(error).toBeNull();
    expect(data).toEqual({ pay_schedule: "monthly_date", pay_anchor: null, nonworking_rule: "before", holiday_region: "england-and-wales" });
  });

  it("the owner can change them", async () => {
    const { error } = await a.client
      .from("profiles")
      .update({ pay_schedule: "every_4_weeks", pay_anchor: "2026-12-07", nonworking_rule: "after", holiday_region: "scotland" })
      .eq("user_id", a.id);
    expect(error).toBeNull();
    const back = await a.client.from("profiles").update({ pay_schedule: "monthly_date", pay_anchor: null, nonworking_rule: "before", holiday_region: null }).eq("user_id", a.id);
    expect(back.error).toBeNull();
  });

  it.each([
    [{ pay_schedule: "weekly" }],
    [{ nonworking_rule: "nearest" }],
    [{ holiday_region: "wales" }],
    // Every 4 weeks needs its anchor, and only every 4 weeks has one.
    [{ pay_schedule: "every_4_weeks", pay_anchor: null }],
    [{ pay_schedule: "monthly_date", pay_anchor: "2026-12-07" }],
  ])("refuses %j", async (patch) => {
    const { error } = await a.client.from("profiles").update(patch).eq("user_id", a.id);
    expect(error?.code).toBe("23514");
  });
});

describe("payday_overrides", () => {
  it("the owner adds, reads and removes a month paid on a different day", async () => {
    const added = await a.client.from("payday_overrides").insert({ month: 12, day: 20 });
    expect(added.error).toBeNull();
    const own = await a.client.from("payday_overrides").select("user_id, month, day");
    expect(own.data).toEqual([{ user_id: a.id, month: 12, day: 20 }]);
    // One per month.
    const again = await a.client.from("payday_overrides").insert({ month: 12, day: 19 });
    expect(again.error?.code).toBe("23505");
  });

  it("another user can't read, change or remove yours", async () => {
    expect((await b.client.from("payday_overrides").select("month")).data).toEqual([]);
    expect((await b.client.from("payday_overrides").update({ day: 1 }).eq("user_id", a.id).select("month")).data).toEqual([]);
    expect((await b.client.from("payday_overrides").delete().eq("user_id", a.id).select("month")).data).toEqual([]);
    const { error } = await b.client.from("payday_overrides").insert({ user_id: a.id, month: 1, day: 1 });
    expect(error?.code).toBe("42501");
    expect((await a.client.from("payday_overrides").select("day")).data).toEqual([{ day: 20 }]);
  });

  it.each([
    [{ month: 0, day: 1 }],
    [{ month: 13, day: 1 }],
    [{ month: 1, day: 0 }],
    [{ month: 1, day: 32 }],
  ])("refuses %j", async (row) => {
    const { error } = await a.client.from("payday_overrides").insert(row);
    expect(error?.code).toBe("23514");
  });
});

describe("bank_holidays", () => {
  const row = { region: "scotland", date: "2031-11-30", title: "St Andrew’s Day" };

  afterAll(async () => {
    await admin.from("bank_holidays").delete().eq("date", row.date);
  });

  it("only the server's account writes them", async () => {
    const { error } = await admin.from("bank_holidays").upsert(row);
    expect(error).toBeNull();
  });

  it("anyone signed in reads them", async () => {
    const { data, error } = await a.client.from("bank_holidays").select("region, date, title").eq("date", row.date);
    expect(error).toBeNull();
    expect(data).toEqual([row]);
  });

  it("nobody signed in can write them", async () => {
    expect((await a.client.from("bank_holidays").insert({ ...row, date: "2031-12-01" })).error?.code).toBe("42501");
    expect((await a.client.from("bank_holidays").update({ title: "x" }).eq("date", row.date)).error?.code).toBe("42501");
    expect((await a.client.from("bank_holidays").delete().eq("date", row.date)).error?.code).toBe("42501");
    const still = await a.client.from("bank_holidays").select("title").eq("date", row.date);
    expect(still.data).toEqual([{ title: row.title }]);
  });

  it("signed out, nobody reads them", async () => {
    const { error } = await signedOutClient().from("bank_holidays").select("date").limit(1);
    expect(error?.code).toBe("42501");
  });

  it("the local database is seeded with the recorded copy of GOV.UK's list", async () => {
    const { data } = await a.client.from("bank_holidays").select("region, date").eq("date", "2026-11-30");
    expect(data).toEqual([{ region: "scotland", date: "2026-11-30" }]);
  });

  it.each([[{ region: "wales" }], [{ title: "" }]])("refuses %j", async (patch) => {
    const { error } = await admin.from("bank_holidays").insert({ ...row, date: "2031-12-02", ...patch });
    expect(error?.code).toBe("23514");
  });
});
