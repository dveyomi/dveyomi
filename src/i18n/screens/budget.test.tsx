import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@/i18n/client";
import type { BudgetSummary, Period } from "@/lib/calc";
import type { CategoryRow } from "@/lib/data/types";

vi.mock("@/app/(app)/budget/actions", () => ({ saveCategoryAction: vi.fn(), deleteCategoryAction: vi.fn(), removeFromBudgetAction: vi.fn() }));
vi.mock("@/app/(app)/budget/fundActions", () => ({ confirmSavingsAction: vi.fn(), saveFundAction: vi.fn(), addFundMovementAction: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));

import { BudgetOverview } from "@/components/BudgetOverview";

const period: Period = { start: "2026-10-25", end: "2026-11-24", nextStart: "2026-11-25" };
const categories: CategoryRow[] = [
  { id: "rent", name: "房租", kind: "need", icon: null, colour: null, user_id: "u1" },
  { id: "fun", name: "外食", kind: "want", icon: null, colour: null, user_id: "u1" },
];
const summary: BudgetSummary = {
  poolPence: 3000000,
  spentPence: 0,
  leftToSpendPence: 3000000,
  essentialsPence: 2000000,
  essentials: [{ categoryId: "rent", pence: 2000000 }],
  billsDuePence: 0,
  billsDueCount: 0,
  billsDueLastDate: null,
  freeToSpendPence: 1000000,
  unallocatedPence: 0,
  overAllocatedPence: 0,
  daysLeft: 3,
  safeToSpendPerDayPence: 333300,
  categories: [
    { categoryId: "rent", kind: "need", allocatedPence: 2000000, spentPence: 0, leftPence: 2000000, overPence: 0, noBudget: false },
    { categoryId: "fun", kind: "want", allocatedPence: 1000000, spentPence: 0, leftPence: 1000000, overPence: 0, noBudget: false },
  ],
  status: "on_track",
};

describe("the Budget tab in Traditional Chinese with NT$", () => {
  it("labels the figures in Chinese and writes amounts in NT$", () => {
    render(
      <I18nProvider locale="zh-TW" currency="TWD">
        <BudgetOverview period={period} summary={summary} categories={categories} saving={{ funds: [], waiting: [] }} today="2026-11-22" tab="spending" />
      </I18nProvider>,
    );
    expect(screen.getByText("進度正常")).toBeInTheDocument();
    expect(screen.getByText("每日可安心花用")).toBeInTheDocument();
    expect(screen.getByText("還能花")).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "目前已花" })).toHaveAttribute(
      "aria-valuetext",
      expect.stringMatching(/^已花 \d+%，時間已過 \d+% · 比進度(少|多)花 NT\$[\d,]+$/),
    );
    expect(screen.getByRole("heading", { name: /^必要支出/ })).toBeInTheDocument();
    expect(screen.getByText(/ · 剩 3 天$/)).toBeInTheDocument();
    expect(screen.getByText("10月25日")).toBeInTheDocument();
    expect(screen.getByText("11月24日")).toBeInTheDocument();
  });

  it("works the daily figure through in Chinese (D1i)", () => {
    render(
      <I18nProvider locale="zh-TW" currency="TWD">
        <BudgetOverview
          period={period}
          summary={{ ...summary, billsDuePence: 59900, billsDueCount: 2, billsDueLastDate: "2026-11-24", freeToSpendPence: 940100, safeToSpendPerDayPence: 313367 }}
          categories={categories}
          saving={{ funds: [], waiting: [] }}
          today="2026-11-22"
          tab="spending"
        />
      </I18nProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "每日可安心花用是什麼" }));
    const sheet = screen.getByRole("dialog", { name: /^每天 NT\$/ });
    const items = within(within(sheet).getByRole("list", { name: "計算方式" })).getAllByRole("listitem").map((li) => li.textContent);
    expect(items[0]).toMatch(/^還能花/);
    expect(items[1]).toMatch(/^還要花的必要支出房租 NT\$/);
    expect(items[2]).toMatch(/^還要付的帳單11月24日 前 2 筆付款− NT\$/);
    expect(items[3]).toMatch(/^可自由花用/);
    expect(items[4]).toMatch(/^剩餘天數今天到 11月24日÷ 3$/);
    expect(sheet).toHaveTextContent("今天少花一點，明天每天能花的就會變多。");
  });
});
