import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ListPickerSheet } from "./ListPickerSheet";

const options = [
  { value: "spending", name: "Spending money", detail: "This budget · £2,356.98 left", icon: "wallet" as const, tint: "brand" as const },
  { value: "taiwan", name: "Taiwan trip", detail: "Trip pot · £1,617.60 left", icon: "plane" as const, tint: "sky" as const },
  { value: "emergency", name: "Emergency savings", detail: "Fund · £1,900.00", icon: "shield" as const, tint: 3 as const },
];

describe("ListPickerSheet", () => {
  it("lists radio rows and marks the picked option aria-checked", () => {
    render(<ListPickerSheet title="Paid from" subtitle="Where the money comes out of." open onClose={() => {}} options={options} value="spending" onChange={() => {}} />);
    const sheet = screen.getByRole("dialog", { name: "Paid from" });
    expect(within(sheet).getByText("Where the money comes out of.")).toBeInTheDocument();
    expect(within(sheet).getByRole("radio", { name: /Spending money/ })).toHaveAttribute("aria-checked", "true");
    expect(within(sheet).getByRole("radio", { name: /Taiwan trip/ })).toHaveAttribute("aria-checked", "false");
    expect(within(sheet).getByRole("radiogroup", { name: "Paid from" })).toBeInTheDocument();
  });

  it("picking calls onChange; Done closes", () => {
    const onChange = vi.fn();
    const onClose = vi.fn();
    render(<ListPickerSheet title="Paid from" open onClose={onClose} options={options} value="spending" onChange={onChange} />);
    fireEvent.click(screen.getByRole("radio", { name: /Taiwan trip/ }));
    expect(onChange).toHaveBeenCalledWith("taiwan");
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("pickCloses (B7g): no Done; picking chooses and closes, and the picked name is 600, the rest 500", () => {
    const onChange = vi.fn();
    const onClose = vi.fn();
    render(<ListPickerSheet title="Count spending from" open onClose={onClose} options={options} value="spending" onChange={onChange} pickCloses />);
    expect(screen.queryByRole("button", { name: "Done" })).toBeNull();
    expect(screen.getByText("Spending money")).toHaveClass("font-semibold");
    expect(screen.getByText("Taiwan trip")).toHaveClass("font-medium");
    fireEvent.click(screen.getByRole("radio", { name: /Taiwan trip/ }));
    expect(onChange).toHaveBeenCalledWith("taiwan");
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("check look (C8 Repeat): a tick on the picked row, Done in the header, no radios", () => {
    const onClose = vi.fn();
    render(
      <ListPickerSheet look="check" title="Repeat" subtitle="The app adds it for you on these dates." open onClose={onClose} options={[{ value: "never", name: "Never" }, { value: "monthly", name: "Monthly" }]} value="never" onChange={vi.fn()} />,
    );
    const sheet = screen.getByRole("dialog", { name: "Repeat" });
    expect(within(sheet).getByRole("radio", { name: "Never" }).querySelector("[data-check]")).not.toBeNull();
    expect(within(sheet).getByRole("radio", { name: "Monthly" }).querySelector("[data-check]")).toBeNull();
    expect(sheet.querySelectorAll("[data-radio-mark]")).toHaveLength(0);
    expect(within(sheet).getAllByRole("button", { name: "Done" })).toHaveLength(1);
  });

  it("a mark in the circle (A1a's EN and 中, A2a's £ … NT$): brand tint, 14/600 brand ink, no icon", () => {
    render(
      <ListPickerSheet title="Language" open onClose={() => {}} value="en" onChange={() => {}} options={[{ value: "en", name: "English", detail: "English (UK)", mark: "EN" }, { value: "zh", name: "繁體中文", detail: "Traditional Chinese (Taiwan)", mark: "中" }]} />,
    );
    const mark = screen.getByText("EN");
    expect(mark).toHaveClass("text-label", "font-semibold");
    expect(mark.parentElement).toHaveClass("size-icon-circle", "bg-accent-tint", "text-accent-tint-ink");
    expect(screen.getByRole("radio", { name: /English/ })).toHaveAccessibleName(/^English/);
  });

  it("a flag in a tinted circle (I9's UK time and Taiwan time)", () => {
    render(<ListPickerSheet title="Home time zone" open onClose={() => {}} value="uk" onChange={() => {}} options={[{ value: "uk", name: "UK time", detail: "London · GMT now", flag: "🇬🇧" }, { value: "tw", name: "Taiwan time", detail: "Taipei · GMT+8", flag: "🇹🇼", tint: 3 }]} />);
    expect(screen.getByText("🇬🇧").parentElement).toHaveClass("size-icon-circle", "bg-accent-tint");
    expect(screen.getByText("🇹🇼").parentElement).not.toHaveClass("bg-accent-tint");
  });

  it("puts extra content under the rows, above Done (I9's search)", () => {
    render(<ListPickerSheet title="Home time zone" open onClose={() => {}} value="uk" onChange={() => {}} options={[{ value: "uk", name: "UK time" }]} footer={<p>Search here</p>} />);
    const sheet = screen.getByRole("dialog", { name: "Home time zone" });
    const text = sheet.textContent ?? "";
    expect(text.indexOf("Search here")).toBeGreaterThan(text.indexOf("UK time"));
    expect(text.indexOf("Search here")).toBeLessThan(text.indexOf("Done"));
  });
});
