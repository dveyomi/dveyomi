import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { TripFlagSheet } from "./TripFlagSheet";

const show = (props: Partial<Parameters<typeof TripFlagSheet>[0]> = {}) => {
  const onPick = vi.fn();
  render(<TripFlagSheet open name="Japan" value="🇯🇵" recent={["🇹🇼", "🇵🇹"]} onPick={onPick} onClose={vi.fn()} {...props} />);
  return onPick;
};

describe("Trip flag (H1-4, H1-5)", () => {
  it("ticks the flag from the name at the top, then the plane, then your other trips' flags", () => {
    show();
    const sheet = screen.getByRole("dialog", { name: "Trip flag" });
    expect(within(sheet).getByRole("searchbox", { name: "Search countries" })).toBeInTheDocument();
    const fromName = within(sheet).getByRole("group", { name: "From the name" });
    expect(within(fromName).getByRole("radio", { name: "Japan" })).toHaveAttribute("aria-checked", "true");
    const other = within(sheet).getByRole("group", { name: "Other" });
    expect(within(other).getAllByRole("radio").map((r) => r.textContent)).toEqual(["PlaneFor trips to several places, or any name", "🇹🇼Taiwan", "🇵🇹Portugal"]);
  });

  it("searching lists countries, with the city that found one; a tap picks it", () => {
    const onPick = show();
    fireEvent.change(screen.getByRole("searchbox", { name: "Search countries" }), { target: { value: "Lis" } });
    const found = screen.getByRole("group", { name: "Countries" });
    expect(within(found).getByRole("radio", { name: /Portugal/ })).toHaveTextContent("PortugalLisbon");
    fireEvent.click(within(found).getByRole("radio", { name: /Portugal/ }));
    expect(onPick).toHaveBeenCalledWith("🇵🇹");
  });

  it("the plane picks no flag", () => {
    const onPick = show();
    fireEvent.click(screen.getByRole("radio", { name: /Plane/ }));
    expect(onPick).toHaveBeenCalledWith(null);
  });
});
