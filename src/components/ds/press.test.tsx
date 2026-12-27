import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Button } from "./Button";
import { CategoryPill } from "./CategoryPill";
import { Chip } from "./Chip";
import { ChoicePills } from "./ChoicePills";
import { ExpenseRow } from "./ExpenseRow";
import { HeaderButton } from "./HeaderButton";
import { IconButton } from "./IconButton";
import { ListPickerSheet } from "./ListPickerSheet";
import { ListRow } from "./ListRow";
import { PickerRow } from "./PickerRow";
import { SelectPill } from "./SelectPill";

const noop = () => {};

describe("pressing (R145, Motion 3A)", () => {
  it.each([
    ["Button", <Button key="b" size="bottom" variant="primary">Go</Button>],
    ["a Button link", <Button key="l" size="card" variant="tonal" href="/x">Go</Button>],
    ["CategoryPill", <CategoryPill key="c" name="Go" selected={false} onClick={noop} />],
    ["a CategoryPill link", <CategoryPill key="cl" name="Go" href="/x" />],
    ["Chip", <Chip key="h" size="tap" tone="brand" onClick={noop}>Go</Chip>],
    ["a Chip link", <Chip key="hl" size="tap" tone="brand" href="/x">Go</Chip>],
    ["IconButton", <IconButton key="i" icon="back" label="Go" onClick={noop} />],
    ["an IconButton link", <IconButton key="il" icon="back" label="Go" href="/x" />],
    ["HeaderButton", <HeaderButton key="d" icon="plus" onClick={noop}>Go</HeaderButton>],
    ["a HeaderButton link", <HeaderButton key="dl" icon="plus" href="/x">Go</HeaderButton>],
    ["SelectPill", <SelectPill key="s" icon="wallet" label="Go" value="Go" onOpen={noop} />],
  ])("%s shrinks a little", (_, el) => {
    render(el);
    expect(screen.queryByRole("button") ?? screen.getByRole("link")).toHaveClass("press");
  });

  it("a choice pill shrinks", () => {
    render(<ChoicePills label="Day" options={[{ value: "1", label: "1" }]} value="1" onChange={noop} />);
    expect(screen.getByRole("radio")).toHaveClass("press");
  });

  it("a chip you only read doesn't", () => {
    render(<Chip size="read" tone="neutral">Now</Chip>);
    expect(screen.getByText("Now")).not.toHaveClass("press");
  });

  it("rows turn grey instead: a list row, an expense, a picker row, a sheet's options", () => {
    const { rerender } = render(<ListRow icon="wallet" title="Grocery" href="/x" />);
    expect(screen.getByRole("link")).toHaveClass("press-row");
    rerender(<ExpenseRow href="/x" icon="utensils" colour={5} paidWith="Card" expense={{ amountPence: 640, name: "Pret", categoryName: "Eating out" }} />);
    expect(screen.getByRole("link")).toHaveClass("press-row");
    rerender(<ListPickerSheet open title="Pick" onClose={noop} onChange={noop} value="a" options={[{ value: "a", name: "A" }]} />);
    expect(screen.getByRole("radio")).toHaveClass("press-row");
  });

  it("a picker row with its own box fills to its edges, no further", () => {
    render(<PickerRow label="Date" value="Today" onOpen={noop} />);
    expect(screen.getByRole("button")).toHaveClass("press-fill");
  });

  it("a row in a shared box, and one in a card, are grey past their words", () => {
    const { rerender } = render(<PickerRow look="joined" label="Date" value="Today" onOpen={noop} />);
    expect(screen.getByRole("button")).toHaveClass("press-row");
    rerender(<PickerRow look="grouped" label="Date" value="Today" onOpen={noop} />);
    expect(screen.getByRole("button")).toHaveClass("press-row");
  });

  it("a row you can't tap does nothing", () => {
    render(<ListRow icon="wallet" title="Left over" />);
    expect(document.querySelector(".press-row")).toBeNull();
  });
});
