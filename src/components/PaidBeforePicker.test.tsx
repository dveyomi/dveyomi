import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PaidBeforeChoice } from "@/lib/data/trips";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh: vi.fn() }) }));
import { PaidBeforePicker } from "./PaidBeforePicker";

const TRIP = { id: "11111111-1111-4111-8111-111111111111", name: "Taiwan", flag: "🇹🇼", startDate: "2026-12-04" };
const c = (id: string, name: string, date: string, amountPence: number, note: string | null, categoryName: string): PaidBeforeChoice => ({
  id,
  name,
  note,
  date,
  amountPence,
  categoryId: `cat-${categoryName}`,
  categoryName,
  categoryKind: "want",
  categoryIcon: null,
});
const CHOICES = [
  c("a", "EVA Air", "2026-11-26", 68900, "London–Taipei", "Transport"),
  c("b", "Booking.com", "2026-11-26", 41200, "Taipei hostel", "Holidays"),
  c("c", "Travel insurance", "2026-11-23", 3840, null, "Insurance"),
];
const categories = CHOICES.map((x) => ({ id: x.categoryId, name: x.categoryName, colour: null }));
const add = vi.fn(async () => ({ added: 2 }));
const show = (choices = CHOICES) => render(<PaidBeforePicker trip={TRIP} choices={choices} categories={categories} add={add} />);

beforeEach(() => {
  add.mockClear();
  push.mockClear();
  window.sessionStorage.clear();
});

describe("Paid before the trip (H4-11, R139)", () => {
  it("lists them by date, newest first, each a row to tick with the note, category and price", () => {
    show();
    expect(screen.getByRole("heading", { name: "Paid before the trip" })).toBeInTheDocument();
    expect(screen.getByText("🇹🇼 Taiwan · from 4 Dec")).toBeInTheDocument();
    expect(screen.getByText("Already in the app, before 4 Dec. Tick what was for this trip.")).toBeInTheDocument();
    const eva = screen.getByRole("checkbox", { name: /EVA Air/ });
    expect(eva).not.toBeChecked();
    const row = eva.closest("label")!;
    expect(row).toHaveTextContent("London–Taipei · Transport");
    expect(row).toHaveTextContent("£689.00");
    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(["Thu 26 Nov", "Mon 23 Nov"]);
    expect(screen.getByText("Insurance").closest("label")).toHaveTextContent("Travel insurance");
  });

  it("the button stays off until something is ticked, then says how many and how much (H4-12)", () => {
    show();
    expect(screen.getByRole("button", { name: "Choose expenses to add" })).toBeDisabled();
    fireEvent.click(screen.getByRole("checkbox", { name: /EVA Air/ }));
    fireEvent.click(screen.getByRole("checkbox", { name: /Booking.com/ }));
    expect(screen.getByRole("button", { name: "Add 2 to Taiwan · £1,101.00" })).toBeEnabled();
  });

  it("search filters by name, note or category, and ticks survive it (H4-13)", () => {
    show();
    fireEvent.click(screen.getByRole("checkbox", { name: /EVA Air/ }));
    fireEvent.change(screen.getByRole("searchbox", { name: "Search expenses" }), { target: { value: "hostel" } });
    expect(screen.queryByRole("checkbox", { name: /EVA Air/ })).toBeNull();
    expect(screen.getByRole("checkbox", { name: /Booking.com/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add 1 to Taiwan · £689.00" })).toBeEnabled();
  });

  it("no match: says so and points to a new expense (H4-14)", () => {
    show();
    fireEvent.change(screen.getByRole("searchbox", { name: "Search expenses" }), { target: { value: "ferry" } });
    expect(screen.getByText("No expenses match “ferry”")).toBeInTheDocument();
    expect(screen.getByText("Try another word, or add it as a new expense.")).toBeInTheDocument();
  });

  it("Add a new expense opens the form for this trip, dated the day before it starts", () => {
    show();
    const link = screen.getByRole("link", { name: "Add a new expense" });
    expect(link.getAttribute("href")).toContain(`trip=${TRIP.id}`);
    expect(link.getAttribute("href")).toContain("date=2026-12-03");
  });

  it("Add saves the ticked ones and goes back to the trip with the toast kept for it", async () => {
    show();
    fireEvent.click(screen.getByRole("checkbox", { name: /EVA Air/ }));
    fireEvent.click(screen.getByRole("checkbox", { name: /Booking.com/ }));
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Add 2 to Taiwan · £1,101.00" })));
    expect(add).toHaveBeenCalledWith(TRIP.id, ["a", "b"]);
    expect(push).toHaveBeenCalledWith(`/expenses/trips/${TRIP.id}`);
    expect(JSON.parse(window.sessionStorage.getItem("pocket:paid-before-toast")!)).toMatchObject({ tripId: TRIP.id, ids: ["a", "b"], count: 2 });
  });

  it("nothing from before the trip yet: says so, with the new expense button still there", () => {
    show([]);
    expect(screen.getByText("Nothing from before 4 Dec yet.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add a new expense" })).toBeInTheDocument();
  });
});
