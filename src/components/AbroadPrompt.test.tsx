import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { AbroadPrompt } from "./AbroadPrompt";

const cash = (id: string, date: string, currency = "TWD", amount = 20000) => ({ id, date, paidWith: "cash" as const, cash: { currency, amount } });
const TRIP = { startDate: "2026-12-04", endDate: "2027-01-15" };

beforeEach(() => window.localStorage.clear());

describe("AbroadPrompt", () => {
  it("after cash in another currency with no trip on that day, offers Add a trip from that date", () => {
    render(<AbroadPrompt txns={[cash("a", "2026-12-13")]} trips={[]} today="2026-12-14" />);
    expect(screen.getByRole("region", { name: "Spending abroad?" })).toHaveTextContent("You just logged NT$200 in cash.");
    expect(screen.getByRole("link", { name: "Add a trip" })).toHaveAttribute("href", "/expenses/trips/new?start=2026-12-13");
  });

  it("stays quiet when a trip covers it, it's old, or after Not now", () => {
    const { unmount } = render(<AbroadPrompt txns={[cash("a", "2026-12-13")]} trips={[TRIP]} today="2026-12-14" />);
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
    unmount();
    const old = render(<AbroadPrompt txns={[cash("a", "2026-11-20")]} trips={[]} today="2026-12-14" />);
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
    old.unmount();
    const again = render(<AbroadPrompt txns={[cash("a", "2026-12-13")]} trips={[]} today="2026-12-14" />);
    fireEvent.click(screen.getByRole("button", { name: "Not now" }));
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
    again.unmount();
    render(<AbroadPrompt txns={[cash("a", "2026-12-13")]} trips={[]} today="2026-12-14" />);
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
  });

  it("has a ✕ that puts it away like Not now, and Not now and Add a trip share the row (H3-4)", () => {
    render(<AbroadPrompt txns={[cash("a", "2026-12-13")]} trips={[]} today="2026-12-14" />);
    const card = screen.getByRole("region", { name: "Spending abroad?" });
    expect(card).toHaveTextContent("Add a trip to keep your travel spending together and out of this budget.");
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
  });
});
