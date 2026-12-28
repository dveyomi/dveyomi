import type { SupabaseClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { seedAudit } from "../../e2e/audit/harness";
import type { SeededUser, Stack } from "../../e2e/session";

// The audit seeds make real accounts on the local stack; a run that fails half-way must not leave the
// ones it already made behind (they pile up and a later run's names clash).

const stack = {} as Stack;
const user = (id: string) => ({ id }) as SeededUser;

describe("seedAudit", () => {
  it("deletes the accounts it already seeded when a later one fails", async () => {
    const deleteUser = vi.fn(async () => ({ error: null }));
    const admin = { auth: { admin: { deleteUser } } } as unknown as SupabaseClient;
    const seeds = {
      "new-user": async () => user("first"),
      "skipped-setup": async () => {
        throw new Error("seed failed");
      },
    };
    await expect(seedAudit(stack, admin, ["new-user", "skipped-setup"], seeds)).rejects.toThrow("seed failed");
    expect(deleteUser).toHaveBeenCalledWith("first");
  });
});

describe("e2e/audit/seed.ts", () => {
  const source = readFileSync(join(process.cwd(), "e2e/audit/seed.ts"), "utf8");
  const seedFunctions = [...source.matchAll(/export async function (seed\w+)\([^)]*\)[^{]*\{\n([\s\S]*?)\n\}/g)];

  it("checks the error of every write it makes with the admin client", () => {
    const unchecked = source.split("\n").filter((l) => /admin\.from\(/.test(l) && /\.(update|insert|delete|upsert)\(/.test(l) && !/must\(/.test(l));
    expect(unchecked).toEqual([]);
  });

  it("makes every account through seeded(), which deletes it if filling it fails", () => {
    expect(seedFunctions.length).toBeGreaterThan(5);
    const bare = seedFunctions.filter(([, name, body]) => name !== "seedNewUser" && !/return seeded\(/.test(body)).map(([, name]) => name);
    expect(bare).toEqual([]);
  });
});
