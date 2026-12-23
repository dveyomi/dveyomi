import { fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { DatePickerSheet } from "./DatePickerSheet";

function Harness({ onClose = () => {} }: { onClose?: () => void }) {
  const [value, setValue] = useState("2026-12-13");
  return <DatePickerSheet title="Date" open onClose={onClose} today="2026-12-13" value={value} onChange={setValue} />;
}

describe("DatePickerSheet", () => {
  it("shows the month, Monday first, today ringed and the picked day filled, with the picked label", () => {
    render(<Harness />);
    const sheet = screen.getByRole("dialog", { name: "Date" });
    expect(within(sheet).getByText("December 2026")).toBeInTheDocument();
    expect(within(sheet).getByText("Today, 13 Dec")).toBeInTheDocument();
    const thirteen = within(sheet).getByRole("button", { name: /13 December/ });
    expect(thirteen).toHaveAttribute("aria-pressed", "true");
    expect(thirteen).toHaveAttribute("aria-current", "date");
    expect(thirteen).toHaveClass("bg-accent", "text-accent-ink");
    // 1 Dec 2026 is a Tuesday: one blank before it.
    const grid = sheet.querySelector("[data-days]")!;
    expect(grid.querySelectorAll("[data-blank]")).toHaveLength(1);
    expect(sheet.querySelector('input[type="date"]')).toBeNull();
  });

  it("Today and Yesterday are quick picks; tapping a day picks it", () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: "Yesterday" }));
    expect(screen.getByText("Yesterday, 12 Dec")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Yesterday" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: /10 December/ }));
    expect(screen.getByText("Thu 10 Dec")).toBeInTheDocument();
    const thirteen = screen.getByRole("button", { name: /13 December/ });
    expect(thirteen).toHaveClass("border-selected", "border-accent-selected");
  });

  it("moves between months", () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: "Previous month" }));
    expect(screen.getByText("November 2026")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Next month" }));
    fireEvent.click(screen.getByRole("button", { name: "Next month" }));
    expect(screen.getByText("January 2027")).toBeInTheDocument();
  });

  it("days outside min and max can't be picked", () => {
    const onChange = vi.fn();
    render(<DatePickerSheet title="Date" open onClose={() => {}} today="2026-12-13" value="2026-12-13" onChange={onChange} max="2026-12-13" />);
    const fourteen = screen.getByRole("button", { name: /14 December/ });
    expect(fourteen).toBeDisabled();
    expect(screen.getByRole("button", { name: "Next month" })).toBeDisabled();
  });

  it("Done closes it", () => {
    const onClose = vi.fn();
    render(<Harness onClose={onClose} />);
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(onClose).toHaveBeenCalledOnce();
  });
});

describe("DatePickerSheet with onDone (E7 Pause)", () => {
  it("Done confirms; Escape and the scrim only close", () => {
    const onDone = vi.fn();
    const onClose = vi.fn();
    const { rerender } = render(<DatePickerSheet title="Pause until" open onClose={onClose} onDone={onDone} today="2026-12-13" value="2027-01-12" onChange={() => {}} />);
    fireEvent.keyDown(document, { key: "Escape" });
    fireEvent.click(document.querySelector("[data-scrim]")!);
    expect(onClose).toHaveBeenCalledTimes(2);
    expect(onDone).not.toHaveBeenCalled();
    rerender(<DatePickerSheet title="Pause until" open onClose={onClose} onDone={onDone} today="2026-12-13" value="2027-01-12" onChange={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(onDone).toHaveBeenCalledTimes(1);
  });
});
