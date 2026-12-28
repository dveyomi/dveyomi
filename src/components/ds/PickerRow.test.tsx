import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PickerGroup, PickerRow } from "./PickerRow";
import { TextInput } from "./TextInput";

describe("PickerRow", () => {
  it("is 52, white, Field border, radius 12; label 132 wide; chevron Ink 3", () => {
    const onOpen = vi.fn();
    render(<PickerRow icon="calendar" label="Date" value="Today, 13 Dec" onOpen={onOpen} />);
    const row = screen.getByRole("button", { name: "Date Today, 13 Dec" });
    expect(row).toHaveClass("h-picker", "bg-card", "border", "border-border-field", "rounded-field");
    expect(screen.getByText("Date").closest("[data-row-label]")).toHaveClass("w-label", "shrink-0");
    expect(row.querySelector("[data-chevron]")).toHaveClass("text-muted-2");
    fireEvent.click(row);
    expect(onOpen).toHaveBeenCalledOnce();
  });

  it("truncates a long value instead of wrapping the label", () => {
    render(<PickerRow label="Paid from" value="A very long trip name to somewhere far away" onOpen={() => {}} />);
    expect(screen.getByText("A very long trip name to somewhere far away")).toHaveClass("truncate");
    expect(screen.getByText("Paid from").closest("[data-row-label]")).toHaveClass("whitespace-nowrap");
  });
});

describe("TextInput", () => {
  it("is 44, Field border, radius 12; focus is a 1.5 brand border", () => {
    render(<TextInput label="Name" placeholder="e.g. Rent" />);
    const input = screen.getByRole("textbox", { name: "Name" });
    expect(input).toHaveClass("h-input", "border", "border-border-field", "rounded-field", "bg-card");
    expect(input).toHaveClass("focus:border-accent-selected", "focus:border-selected");
    expect(input).toHaveClass("placeholder:text-muted-2");
  });

  it("never takes flex-1 itself: in a column of fields it would collapse to no height", () => {
    render(<TextInput label="Name" />);
    expect(screen.getByRole("textbox", { name: "Name" })).not.toHaveClass("flex-1");
  });

  it("passes value and onChange through", () => {
    const onChange = vi.fn();
    render(<TextInput label="Amount" value="120.00" onChange={onChange} inputMode="decimal" />);
    const input = screen.getByRole("textbox", { name: "Amount" });
    expect(input).toHaveValue("120.00");
    expect(input).toHaveAttribute("inputmode", "decimal");
    fireEvent.change(input, { target: { value: "121" } });
    expect(onChange).toHaveBeenCalled();
  });

  it("an amount field in a row is 112 wide, right-aligned, and never flex-1", () => {
    render(<TextInput label="Budget for Grocery" size="amount" align="end" defaultValue="£400.00" />);
    const input = screen.getByRole("textbox", { name: "Budget for Grocery" });
    expect(input).toHaveClass("w-28", "shrink-0", "text-right", "h-input", "border-border-field", "focus:border-selected");
    expect(input).not.toHaveClass("w-full", "flex-1");
  });

  it("a leading label sits inside the field; the border and focus ring are the field's", () => {
    render(<TextInput label="Budget amount" leading={<span>Budget amount</span>} align="end" defaultValue="£400" />);
    const input = screen.getByRole("textbox", { name: "Budget amount" });
    const box = input.closest("label")!;
    expect(box).toHaveClass("h-input", "rounded-field", "border", "border-border-field", "focus-within:border-accent-selected", "focus-within:border-selected");
    expect(box).toHaveTextContent("Budget amount");
    expect(input).toHaveClass("text-right");
  });

  it("shows an error under the field, in words and a red border, not by colour alone", () => {
    render(<TextInput label="Savings" size="amount" error="Enter £0.00 or more, e.g. 12.50" defaultValue="abc" />);
    const input = screen.getByRole("textbox", { name: "Savings" });
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveClass("border-danger-fg");
    expect(input).toHaveAccessibleDescription("Enter £0.00 or more, e.g. 12.50");
    expect(screen.getByText("Enter £0.00 or more, e.g. 12.50")).toHaveClass("text-danger-fg");
  });

  it("shows an aside 132 wide beside it", () => {
    render(<TextInput label="Amount" defaultValue="120.00" aside="32% of £373.83" />);
    expect(screen.getByText("32% of £373.83")).toHaveClass("w-label", "text-right");
  });
});

describe("PickerRow in a card (E7)", () => {
  it("grouped: no border of its own, 52, label in ink, value in Ink 2, a divider between rows", () => {
    render(<PickerRow look="grouped" icon="repeat" label="How often" value="Monthly" onOpen={() => {}} />);
    const row = screen.getByRole("button", { name: "How often Monthly" });
    expect(row).toHaveClass("min-h-picker", "border-b", "border-border", "last:border-b-0");
    expect(row).not.toHaveClass("border-border-field", "rounded-field");
    expect(screen.getByText("How often")).toHaveClass("text-text");
    expect(screen.getByText("Monthly")).toHaveClass("text-muted");
    expect(screen.getByText("Monthly")).not.toHaveClass("font-medium");
  });

  it("grouped strong (F4, G5): label in Ink 2, value in ink 600", () => {
    render(<PickerRow look="grouped" strong label="Target" value="£2,000" onOpen={() => {}} />);
    expect(screen.getByText("Target")).toHaveClass("text-muted");
    expect(screen.getByText("£2,000")).toHaveClass("text-text", "font-semibold");
  });
});

describe("setup's fields (A2, A3b): the label above, 52 tall", () => {
  it("wideLabel: Home currency is never cut; the label is at least 132", () => {
    render(<PickerRow wideLabel icon="coins" label="Home currency" value="£ Pound sterling" onOpen={() => {}} />);
    expect(screen.getByText("Home currency").closest("[data-row-label]")).toHaveClass("min-w-label", "shrink-0");
    expect(screen.getByText("Home currency").closest("[data-row-label]")).not.toHaveClass("w-label");
  });

  it("PickerRow look=select: the label above (14/500), the value alone in ink 16, a chevron", () => {
    const onOpen = vi.fn();
    render(<PickerRow look="select" label="Payday" value="24th of each month" onOpen={onOpen} />);
    const row = screen.getByRole("button", { name: "Payday 24th of each month" });
    expect(row).toHaveClass("h-picker", "rounded-field", "border-border-field", "bg-card", "px-4", "text-body");
    expect(screen.getByText("Payday")).toHaveClass("text-label", "font-medium");
    expect(screen.getByText("24th of each month")).toHaveClass("truncate", "text-text");
    fireEvent.click(row);
    expect(onOpen).toHaveBeenCalledOnce();
  });

  it("TextInput size=tall: the label shows above, the field is 52 with 16 padding, a symbol before the value", () => {
    render(<TextInput size="tall" label="Set aside each payday" prefix="£" defaultValue="400.00" inputMode="decimal" />);
    const input = screen.getByRole("textbox", { name: "Set aside each payday" });
    expect(screen.getByText("Set aside each payday")).toHaveClass("text-label", "font-medium");
    const box = input.closest("[data-field]")!;
    expect(box).toHaveClass("h-picker", "px-4", "rounded-field", "border-border-field", "bg-card");
    expect(screen.getByText("£")).toHaveClass("text-muted");
    expect(input).toHaveClass("text-body");
  });

  it("a tall field with an error: red border and the words under it", () => {
    render(<TextInput size="tall" label="Name" defaultValue="" error="Give the fund a name, or skip it for now." />);
    expect(screen.getByRole("textbox", { name: "Name" }).closest("[data-field]")).toHaveClass("border-danger-fg");
    expect(screen.getByText("Give the fund a name, or skip it for now.")).toBeInTheDocument();
  });

  it("fixed: shown, not a choice (H3-14n's Paid from): no button, grey fill, label and value", () => {
    render(<PickerRow look="fixed" label="Paid from" value="My monthly budget" />);
    expect(screen.queryByRole("button")).toBeNull();
    const row = screen.getByText("My monthly budget").closest("[data-fixed]")!;
    expect(row).toHaveClass("bg-card-raised", "h-picker", "rounded-field");
    expect(row).toHaveTextContent("Paid from");
  });
});

describe("PickerGroup (Date with Repeat, option C)", () => {
  it("puts its rows in one field box: the border is the box's, with a divider between the 52 rows", () => {
    const { container } = render(
      <PickerGroup>
        <PickerRow look="joined" icon="calendar" label="Date" value="Today" onOpen={() => {}} />
        <PickerRow look="joined" icon="repeat" label="Repeat" value="Never" onOpen={() => {}} />
      </PickerGroup>,
    );
    expect(container.querySelector("[data-picker-group]")).toHaveClass("rounded-field", "border", "border-border-field", "bg-card");
    for (const name of ["Date Today", "Repeat Never"]) {
      const row = screen.getByRole("button", { name });
      expect(row).toHaveClass("h-picker", "border-b", "border-border", "last:border-b-0");
      expect(row).not.toHaveClass("rounded-field");
    }
  });
});
