import { afterEach, describe, expect, it } from "vitest";
import { admin, createSignedInUser, deleteUser, type TestUser } from "@/db/testClients";

let user: TestUser | undefined;
afterEach(async () => {
  await deleteUser(user);
  user = undefined;
});

// 0045: the sign-in callback fills a new profile's language and currency once (R114, R116), and never
// again over what was chosen since.
describe("profiles.signin_defaults_at (0045)", () => {
  it("is empty for a new profile, and the owner's conditional fill works once only", async () => {
    user = await createSignedInUser("signin-defaults");
    const fresh = await admin.from("profiles").select("signin_defaults_at").eq("user_id", user.id).single();
    expect(fresh.data).toEqual({ signin_defaults_at: null });

    const fill = (language: string, currency: string) =>
      user!.client
        .from("profiles")
        .update({ language, currency, signin_defaults_at: new Date().toISOString() })
        .eq("user_id", user!.id)
        .is("signin_defaults_at", null)
        .select("language");
    expect((await fill("zh-TW", "TWD")).data).toEqual([{ language: "zh-TW" }]);
    expect((await fill("en-GB", "GBP")).data).toEqual([]);
    const after = await admin.from("profiles").select("language, currency").eq("user_id", user.id).single();
    expect(after.data).toEqual({ language: "zh-TW", currency: "TWD" });
  });
});
