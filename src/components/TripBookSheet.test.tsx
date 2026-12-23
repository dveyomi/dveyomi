import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { TripBookSheet } from "./TripBookSheet";

describe("Flights booked (H1-12)", () => {
  it("asks the real price against the estimate, says what it does to spending money, and marks it booked", () => {
    const onSave = vi.fn();
    render(<TripBookSheet open name="Flights" estimatePence={60000} onClose={vi.fn()} onSave={onSave} effect={(p) => ({ spendingPence: 200000 - p, perDayPence: Math.floor((200000 - p) / 15) })} />);
    expect(screen.getByRole("dialog", { name: "Flights booked" })).toBeInTheDocument();
    expect(screen.getByText(/You estimated/)).toHaveTextContent("You estimated £600. What did the flights cost?");
    fireEvent.change(screen.getByRole("textbox", { name: "Real price" }), { target: { value: "500" } });
    expect(screen.getByText(/Spending money goes up to/)).toHaveTextContent("Spending money goes up to £1,500, so about £100 a day");
    fireEvent.click(screen.getByRole("button", { name: "Mark as booked" }));
    expect(onSave).toHaveBeenCalledWith(50000);
  });
});
