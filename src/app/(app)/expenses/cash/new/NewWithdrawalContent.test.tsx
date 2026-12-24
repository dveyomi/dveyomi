import { describe, expect, it, vi } from "vitest";
import { isValidElement, type ReactElement } from "react";

vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/i18n/server", () => ({ getServerI18n: vi.fn(async () => ({ currency: "GBP" })) }));
vi.mock("@/lib/supabase/server", () => ({ getUserId: vi.fn(async () => "u1"), createClient: vi.fn(async () => ({})) }));
vi.mock("@/lib/today", () => ({ getToday: vi.fn(async () => "2026-12-13") }));
vi.mock("@/lib/data/cash", () => ({ loadCashView: vi.fn(async () => ({ pots: [] })) }));
vi.mock("@/lib/data/funds", () => ({ loadSavingView: vi.fn(async () => ({ funds: [] })) }));
const trips = {
  t1: { id: "t1", name: "Taiwan", fundId: null },
  t2: { id: "t2", name: "Japan", fundId: "f2" },
} as Record<string, { id: string; name: string; fundId: string | null }>;
vi.mock("@/lib/data/trips", () => ({
  listTripMoney: vi.fn(async () => []),
  loadTrip: vi.fn(async (_db: unknown, id: string) => trips[id] ?? null),
}));

import { NewWithdrawalContent } from "./NewWithdrawalContent";

const props = async (trip?: string) => {
  const el = (await NewWithdrawalContent({ searchParams: Promise.resolve(trip ? { trip } : {}) })) as ReactElement<{ fromBudgetOnly?: boolean }>;
  expect(isValidElement(el)).toBe(true);
  return el;
};

describe("Take out cash opened from a trip (R141)", () => {
  it("a trip with no budget: Paid from is fixed to the monthly budget", async () => {
    expect((await props("t1")).props.fromBudgetOnly).toBe(true);
  });
  it("a trip with its own money, or no trip: Paid from stays a choice", async () => {
    expect((await props("t2")).props.fromBudgetOnly).toBe(false);
    expect((await props()).props.fromBudgetOnly).toBe(false);
    expect((await props("nope")).props.fromBudgetOnly).toBe(false);
  });
  it("is keyed by its link, so a kept screen never shows the last trip's mode", async () => {
    expect((await props("t1")).key).not.toBe((await props()).key);
  });
});
