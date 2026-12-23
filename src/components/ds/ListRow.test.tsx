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

describe("ListRow for a recurring payment (E1, E2)", () => {
  it("ends with an Ink 3 chevron inside the link when it opens a screen", () => {
    render(<ListRow icon={icon} title="Spotify" detail="Due Tue 15 Dec · every month" amount="£11.99" href="/expenses/recurring/1" chevron />);
    const link = screen.getByRole("link", { name: /Spotify/ });
    expect(link.querySelector("[data-chevron]")).toHaveClass("text-muted-2");
  });

  it("a tag under the detail (24, Pays off a debt) lets the row grow past 64", () => {
    const { container } = render(<ListRow icon={icon} title="Clearpay · Zara" detail="Due Wed 23 Dec · 2 of 4 left" amount="£40.00" tag={<span>Pays off a debt: £80 left</span>} />);
    const row = container.firstElementChild!;
    expect(row).toHaveClass("min-h-row", "py-2");
    expect(row).not.toHaveClass("h-row");
    expect(screen.getByText("Pays off a debt: £80 left").parentElement).toHaveClass("mt-1");
  });

  it("paused fades the icon and greys the name and amount, keeping the text readable (4.5:1)", () => {
    const { container } = render(<ListRow icon={icon} title="Disney+" detail="Paused until 5 Feb" amount="£7.99" paused />);
    expect(container.querySelector("[data-row-icon]")).toHaveClass("opacity-55");
    expect(screen.getByText("Disney+")).toHaveClass("text-muted");
    expect(screen.getByText("£7.99")).toHaveClass("text-muted");
    expect(container.firstElementChild).not.toHaveClass("opacity-55");
  });
});

describe("ListRow amount still to pay (B1, E3 Coming up)", () => {
  it("amountTone due puts the amount in brand dark", () => {
    render(<ListRow icon={icon} title="Spotify" detail="Due Tue 15 Dec" amount="£11.99" amountTone="due" />);
    expect(screen.getByText("£11.99")).toHaveClass("text-accent-tint-ink");
  });

  it("action: an add row, its name brand 15/600 beside the + circle (B2 Add expense on Sun 6 Dec)", () => {
    render(<ListRow icon={<IconCircle icon="plus" tone="brand" />} title="Add expense on Sun 6 Dec" href="/expenses/new" action />);
    expect(screen.getByText("Add expense on Sun 6 Dec")).toHaveClass("text-accent-fg", "font-semibold");
    expect(screen.getByRole("link", { name: "Add expense on Sun 6 Dec" })).toHaveAttribute("href", "/expenses/new");
  });

  it("a category row on Analytics (B7a, B8): amount over its share, pressed when in focus, faded when another is", () => {
    const onClick = vi.fn();
    const { rerender } = render(<ListRow icon={icon} title="Grocery" detail="9 expenses" amount="£312.43" amountDetail="20%" onClick={onClick} pressed />);
    const row = screen.getByRole("button", { name: /Grocery/ });
    expect(row).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("20%")).toHaveClass("text-caption", "text-muted");
    rerender(<ListRow icon={icon} title="Grocery" detail="9 expenses" amount="£312.43" amountDetail="20%" onClick={onClick} pressed={false} faded />);
    expect(screen.getByRole("button", { name: /Grocery/ })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("button", { name: /Grocery/ }).parentElement).toHaveClass("opacity-45");
    expect(screen.getByRole("button", { name: /Grocery/ }).parentElement).toHaveAttribute("data-faded");
    rerender(<ListRow icon={icon} title="Grocery" detail="9 expenses" amount="£312.43" amountDetail="20%" onClick={onClick} pressed />);
    expect(screen.getByRole("button", { name: /Grocery/ }).parentElement).not.toHaveAttribute("data-faded");
  });
});

describe("ListRow actionLabel (C16)", () => {
  it("names the row's button when what it does is more than the row shows", () => {
    render(<ListRow icon={<span />} title="PRET A MANGER" detail="Eating out" onClick={() => {}} actionLabel="Category for PRET A MANGER: Eating out. Change" />);
    expect(screen.getByRole("button", { name: "Category for PRET A MANGER: Eating out. Change" })).toBeInTheDocument();
  });
  it("amountDetailTone (B7e): the change since last is amber for more, green for less, Ink 2 otherwise", () => {
    const { rerender } = render(<ListRow icon={icon} title="Grocery" detail="9 expenses · 17%" amount="£312.43" amountDetail="£40.10 more" amountDetailTone="more" />);
    expect(screen.getByText("£40.10 more")).toHaveClass("text-warning-fg");
    rerender(<ListRow icon={icon} title="Eating out" detail="9 expenses · 7%" amount="£138.50" amountDetail="£38.30 less" amountDetailTone="less" />);
    expect(screen.getByText("£38.30 less")).toHaveClass("text-positive-fg");
    rerender(<ListRow icon={icon} title="Housing" detail="1 expense · 52%" amount="£950.00" amountDetail="Same" />);
    expect(screen.getByText("Same")).toHaveClass("text-muted");
  });
});

describe("ListRow with a detail that may wrap (H1-2)", () => {
  it("lets the detail take two lines instead of cutting it, and the row grows to fit", () => {
    render(<ListRow icon={<span />} title="Taiwan" detail="Day 10 of 43 · £312.40 spent" amount="£23.17 today" wrapDetail />);
    const detail = screen.getByText("Day 10 of 43 · £312.40 spent");
    expect(detail).toHaveClass("line-clamp-2");
    expect(detail).not.toHaveClass("truncate");
    expect(detail.closest(".min-h-row")).not.toBeNull();
  });
});

describe("ListRow for a fund or a trip on Saving (F1)", () => {
  it("names it in 600 and puts a second detail at the end of the detail line, never cut", () => {
    render(
      <ListRow
        icon={icon}
        title="Emergency savings"
        strong
        amount="£1,900.00"
        bar={{ valuePercent: 38, size: "row", colour: 5 }}
        detail="38% of £5,000"
        detailEnd="No date"
      />,
    );
    expect(screen.getByText("Emergency savings")).toHaveClass("font-semibold");
    const end = screen.getByText("No date");
    expect(end).toHaveClass("shrink-0", "whitespace-nowrap", "text-caption", "text-muted");
    expect(screen.getByText("38% of £5,000")).toHaveClass("truncate");
    expect(end.parentElement).toBe(screen.getByText("38% of £5,000").parentElement);
  });
});

describe("ListRow with a bar and a chevron (F1's Trips)", () => {
  it("puts the chevron after the row's column, centred, not beside the amount", () => {
    render(<ListRow icon={<IconCircle icon="plane" tone="brand" />} title="Taiwan" amount="£1,617.60 left" bar={{ valuePercent: 80, size: "row" }} detail="Spending now" chevron href="/t" />);
    const chevron = document.querySelector("[data-chevron]")!;
    expect(chevron.parentElement).toBe(screen.getByRole("link"));
  });

  it("a setting's value (I1's 24th, UK time, System): 15 Ink 2 regular before the chevron, never cut", () => {
    render(<ListRow icon={<span />} title="Appearance" detail="Light or dark" value="System" chevron href="/x" />);
    const value = screen.getByText("System");
    expect(value).toHaveClass("text-row", "text-muted", "whitespace-nowrap", "shrink-0");
    expect(value).not.toHaveClass("font-semibold");
    expect(screen.getByRole("link")).toHaveTextContent("AppearanceLight or darkSystem");
  });
});
