import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { IconCircle } from "./IconCircle";
import { ListRow } from "./ListRow";

const icon = <IconCircle icon="cart" tone={6} />;

describe("ListRow", () => {
  it("is 64 (h-row) for a name and one line of detail", () => {
    const { container } = render(<ListRow icon={icon} title="Grocery" detail="£360.00 of £400.00" amount="£40.00 left" amountTone="left" />);
    const row = container.firstElementChild!;
    expect(row).toHaveClass("h-row");
    expect(row).not.toHaveClass("h-row-tall");
    expect(screen.getByText("Grocery")).toHaveClass("text-row", "font-medium", "truncate");
    expect(screen.getByText("£360.00 of £400.00")).toHaveClass("text-caption", "text-muted");
    expect(screen.getByText("£40.00 left")).toHaveClass("text-row", "font-semibold", "text-positive-fg", "whitespace-nowrap");
  });

  it("is 72 (h-row-tall) with a bar", () => {
    const { container } = render(<ListRow icon={icon} title="Grocery" detail="of £400" amount="£87.57 left" bar={{ valuePercent: 78, size: "row", colour: 6 }} />);
    expect(container.firstElementChild).toHaveClass("h-row-tall");
    expect(container.querySelector("[data-progress]")).toHaveClass("h-bar-row");
  });

  it("is 72 with a two-line detail", () => {
    const { container } = render(<ListRow icon={icon} title="Guava drink" detail="Eating out" secondLine="you corrected 600 to 60" />);
    expect(container.firstElementChild).toHaveClass("h-row-tall");
  });

  it("over is red", () => {
    render(<ListRow icon={icon} title="Eating out" amount="£22.00 over" amountTone="over" />);
    expect(screen.getByText("£22.00 over")).toHaveClass("text-danger-fg");
  });

  it("drops the divider after the last row of its group", () => {
    const { container } = render(
      <div>
        <ListRow icon={icon} title="A" />
        <ListRow icon={icon} title="B" />
      </div>,
    );
    for (const row of container.firstElementChild!.children) expect(row).toHaveClass("border-b", "border-border", "last:border-b-0");
  });

  it("is a link with href, a button with onClick, and keeps a trailing action outside it", () => {
    const onClick = vi.fn();
    const { rerender } = render(<ListRow icon={icon} title="Grocery" href="/budget/1" trailing={<button type="button">More</button>} />);
    expect(screen.getByRole("link", { name: /Grocery/ })).toHaveAttribute("href", "/budget/1");
    expect(screen.getByRole("link", { name: /Grocery/ }).contains(screen.getByRole("button", { name: "More" }))).toBe(false);
    rerender(<ListRow icon={icon} title="Grocery" onClick={onClick} />);
    fireEvent.click(screen.getByRole("button", { name: /Grocery/ }));
    expect(onClick).toHaveBeenCalledOnce();
  });
});
