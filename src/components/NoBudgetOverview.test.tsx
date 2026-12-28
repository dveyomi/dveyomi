import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { NoBudgetOverview } from "./BudgetOverview";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }), usePathname: () => "/budget", useSearchParams: () => new URLSearchParams() }));

const props = { tab: "spending" as const, saving: { funds: [], waiting: [] }, debts: { debts: [], cleared: [] }, today: "2026-12-21" };

describe("NoBudgetOverview (A6)", () => {
  it("Budget with its three tabs; Spending says No budget yet with Set up budget, opening setup with ✕ (A7)", () => {
    render(<NoBudgetOverview {...props} />);
    expect(screen.getByRole("heading", { level: 1, name: "Budget" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Spending" })).toBeChecked();
    expect(screen.getByRole("heading", { name: "No budget yet" })).toBeInTheDocument();
    expect(screen.getByText(/Tell us when you get paid and how much comes in/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Set up budget" })).toHaveAttribute("href", "/onboarding?from=later");
  });

  it("Saving and Debts still work without a budget (R118)", () => {
    render(<NoBudgetOverview {...props} />);
    fireEvent.click(screen.getByRole("radio", { name: "Debts" }));
    expect(screen.queryByRole("heading", { name: "No budget yet" })).toBeNull();
    expect(screen.getByRole("tabpanel", { name: "Debts" })).toBeInTheDocument();
  });
});
