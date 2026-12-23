import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
import { TripCashQuestion } from "./TripCashQuestion";

const TRIP = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const answer = vi.fn(async () => ({}));
const show = () => render(<TripCashQuestion tripId={TRIP} tripName="Taiwan" endDate="2027-01-15" currency="TWD" localText="NT$1,240" homePence={3035} answer={answer} />);

describe("Leftover cash (H4-8)", () => {
  it("asks what happened to it: I still have it picked, no Suggested, and Confirm", () => {
    show();
    expect(screen.getByText("Cash still in your pocket")).toBeInTheDocument();
    // H4-8 draws the banknote in a green circle.
    expect(document.querySelector(".bg-positive-tint.text-positive-fg")).not.toBeNull();
    expect(screen.getByText("£30.35")).toBeInTheDocument();
    expect(screen.getByText("NT$1,240, at the rate you got · Taiwan trip ended Fri 15 Jan")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "What happened to it?" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "I still have it" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("radio", { name: "I changed it back" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "I spent it" })).toBeInTheDocument();
    expect(screen.queryByText("Suggested")).toBeNull();
    expect(screen.getByRole("button", { name: "Confirm" })).toBeInTheDocument();
  });

  it("Confirm saves the answer and goes back to the trip with it (H4-3c); Decide later just goes back", async () => {
    show();
    fireEvent.click(screen.getByRole("radio", { name: "I spent it" }));
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Confirm" })));
    expect(answer).toHaveBeenCalledWith(TRIP, "TWD", "spent");
    expect(router.push).toHaveBeenCalledWith(`/expenses/trips/${TRIP}?cash=TWD`);
    fireEvent.click(screen.getByRole("button", { name: "Decide later" }));
    expect(router.push).toHaveBeenLastCalledWith(`/expenses/trips/${TRIP}`);
  });
});
