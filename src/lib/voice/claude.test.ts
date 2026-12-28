import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const create = vi.fn();
vi.mock("@anthropic-ai/sdk", () => ({ default: class { messages = { parse: create }; } }));

import { readEntriesWithClaude, voiceEnabled } from "./claude";

const ctx = { today: "2026-12-13", home: "GBP", categories: [{ id: "eat", name: "Eating out", kind: "want" as const }], cashCurrencies: [] };

afterEach(() => {
  vi.unstubAllEnvs();
  create.mockReset();
});

describe("voice reader", () => {
  it("is off without a key, and on with one", () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    vi.stubEnv("E2E_TEST_CLOCK", "");
    expect(voiceEnabled()).toBe(false);
    vi.stubEnv("ANTHROPIC_API_KEY", "sk-test");
    expect(voiceEnabled()).toBe(true);
  });

  it("in the local audit (test clock on a local stack, no key) reads with the stand-in, never Claude", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    vi.stubEnv("E2E_TEST_CLOCK", "1");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:54321");
    expect(voiceEnabled()).toBe(true);
    const answer = (await readEntriesWithClaude("Pret 6.95", ctx)) as { entries: { name: string }[] };
    expect(answer.entries.map((e) => e.name)).toEqual(["Pret"]);
    expect(create).not.toHaveBeenCalled();
  });

  it("the test clock against a hosted project never turns voice on", () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    vi.stubEnv("E2E_TEST_CLOCK", "1");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://abc.supabase.co");
    expect(voiceEnabled()).toBe(false);
  });
});
