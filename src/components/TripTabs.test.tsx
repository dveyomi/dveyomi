import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TripTabs } from "./TripTabs";

describe("TripTabs", () => {
  it("switches between Summary and Expenses and keeps the view in the address", () => {
    render(<TripTabs initial="summary" summary={<p>Summary body</p>} expenses={<p>Expenses body</p>} />);
    expect(screen.getByText("Summary body")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("tab", { name: "Expenses" }));
    expect(screen.getByText("Expenses body")).toBeInTheDocument();
    expect(window.location.search).toBe("?view=expenses");
    fireEvent.click(screen.getByRole("tab", { name: "Summary" }));
    expect(window.location.search).toBe("");
  });

  it("opens on Expenses when the address says so", () => {
    render(<TripTabs initial="expenses" summary={<p>Summary body</p>} expenses={<p>Expenses body</p>} />);
    expect(screen.getByRole("tab", { name: "Expenses" })).toHaveAttribute("aria-selected", "true");
  });
});
