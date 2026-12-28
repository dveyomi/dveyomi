import { describe, expect, it, vi } from "vitest";

// F3's page reads the fund and this budget's Left to spend at the same time, not one after the other.
const calls: string[] = [];
const never = new Promise<never>(() => {});
vi.mock("../load", () => ({ loadFunds: vi.fn(() => (calls.push("funds"), never)) }));
vi.mock("@/lib/data/budget", () => ({ loadBudgetView: vi.fn(() => (calls.push("budget"), never)) }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn(async () => ({})) }));
vi.mock("@/lib/today", () => ({ getToday: vi.fn(async () => "2026-12-23") }));
vi.mock("@/components/FundScreen", () => ({ FundScreen: () => null }));
vi.mock("@/i18n/server", () => ({ getServerI18n: vi.fn() }));

import Page from "./page";

describe("F3's page", () => {
  it("starts loading the fund and the budget together", async () => {
    const page = await Page({ params: Promise.resolve({ fundId: "f1" }) } as never);
    // The Suspense child is the async component that loads.
    const suspense = (page as { props: { children: { props: { children: { type: (p: object) => Promise<unknown>; props: object } } } } }).props.children;
    const child = suspense.props.children;
    void child.type(child.props);
    await new Promise((r) => setTimeout(r, 0));
    expect(calls.toSorted()).toEqual(["budget", "funds"]);
  });
});
