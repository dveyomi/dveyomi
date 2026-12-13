import { afterEach, describe, expect, it } from "vitest";
import { createSignedInUser, deleteUser, type TestUser } from "@/db/testClients";
import { createCategory } from "./category";
import { loadCategoryHints } from "./transactions";
import type { Db } from "./types";

const users: TestUser[] = [];
afterEach(async () => {
  await Promise.all(users.splice(0).map((u) => deleteUser(u)));
});

describe("loadCategoryHints", () => {
  it("remembers each name's newest category, and counts this budget's expenses per category", async () => {
    const u = await createSignedInUser("hints");
    users.push(u);
    await u.client.from("profiles").update({ budget_start_day: 1 }).eq("user_id", u.id);
    const grocery = await createCategory(u.client, { name: "Grocery", kind: "need" });
    const gifts = await createCategory(u.client, { name: "Gifts", kind: "want" });
    const rows = [
      { name: "Tesco", category_id: grocery, amount_pence: 500, date: "2026-10-05" },
      { name: "  TESCO ", category_id: gifts, amount_pence: 900, date: "2026-11-10" },
      { name: "Lidl", category_id: grocery, amount_pence: 300, date: "2026-11-12" },
      { name: "Card", category_id: gifts, amount_pence: 300, date: "2026-11-13" },
    ];
    const ins = await u.client.from("transactions").insert(rows);
    if (ins.error) throw ins.error;
    const hints = await loadCategoryHints(u.client as unknown as Db, "2026-11-21");
    expect(hints.lastByName).toEqual({ tesco: gifts, lidl: grocery, card: gifts });
    expect(hints.usage).toEqual({ [gifts]: 2, [grocery]: 1 });
  });
});
