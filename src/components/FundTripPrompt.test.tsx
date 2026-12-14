import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { FundTripPrompt } from "./FundTripPrompt";

const fund = (id: string, name: string, kind: "saving" | "trip" = "saving") => ({ id, name, kind });

beforeEach(() => window.localStorage.clear());

describe("FundTripPrompt", () => {
  it("asks about a saving fund named like a place, and opens the conversion", () => {
    render(<FundTripPrompt funds={[fund("h", "House deposit"), fund("t", "Taiwan")]} />);
    expect(screen.getByRole("region", { name: "Is Taiwan a trip?" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Make it a trip" })).toHaveAttribute("href", "/budget/funds/t/trip");
  });

  it("Keep as a fund hides it for good", () => {
    const { unmount } = render(<FundTripPrompt funds={[fund("t", "Taiwan")]} />);
    fireEvent.click(screen.getByRole("button", { name: "Keep as a fund" }));
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
    unmount();
    render(<FundTripPrompt funds={[fund("t", "Taiwan")]} />);
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
  });

  it("says nothing for funds not named like a place, or already a trip's money", () => {
    render(<FundTripPrompt funds={[fund("h", "House deposit"), fund("j", "Japan", "trip")]} />);
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
  });
});
