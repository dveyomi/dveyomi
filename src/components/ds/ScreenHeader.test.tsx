import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { IconButton } from "./IconButton";
import { ScreenHeader } from "./ScreenHeader";

const back = vi.fn();
const push = vi.fn();
const steps = vi.hoisted(() => ({ to: 0 }));
vi.mock("@/lib/trail", () => ({ stepsBackTo: () => steps.to, pathBefore: () => undefined, jumpBack: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ back, push }) }));

describe("ScreenHeader", () => {
  it("tab: the page title on the left, 22, with an action on the right", () => {
    render(<ScreenHeader kind="tab" title="Budget" action={<span>On track</span>} />);
    expect(screen.getByRole("heading", { level: 1, name: "Budget" })).toHaveClass("text-page", "font-semibold");
    expect(screen.queryByRole("button", { name: "Back" })).toBeNull();
  });

  it("back: a round Back, the title centred 17/600 with a date line, and an empty 44 on the right", () => {
    const { container } = render(<ScreenHeader kind="back" title="Budget review" subtitle="24 Nov – 23 Dec" />);
    const h = screen.getByRole("heading", { level: 1, name: "Budget review" });
    expect(h).toHaveClass("text-heading", "font-semibold");
    expect(h.parentElement).toHaveClass("text-center");
    expect(screen.getByText("24 Nov – 23 Dec")).toHaveClass("text-caption", "text-muted");
    expect(container.querySelector("[data-header-spacer]")).toHaveClass("size-icon-button");
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(back).toHaveBeenCalledOnce();
  });

  it("back goes to backHref when given", () => {
    render(<ScreenHeader kind="back" title="Grocery" backHref="/budget" />);
    expect(screen.getByRole("link", { name: "Back" })).toHaveAttribute("href", "/budget");
  });

  it("Back and Close go back to the screen you came from, and open it afresh when you didn't (R151)", () => {
    back.mockReset();
    const { rerender } = render(<ScreenHeader kind="close" title="Add expense" backHref="/expenses" />);
    steps.to = 1;
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(back).toHaveBeenCalledOnce();
    expect(push).not.toHaveBeenCalled();
    steps.to = 0;
    rerender(<ScreenHeader kind="close" title="Add expense" backHref="/budget" />);
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(push).toHaveBeenCalledWith("/budget");
  });

  it("leftDisabled (setup while it saves): Back and Close are off", () => {
    const { rerender } = render(<ScreenHeader kind="back" title="Set up" onBack={vi.fn()} leftDisabled />);
    expect(screen.getByRole("button", { name: "Back" })).toBeDisabled();
    rerender(<ScreenHeader kind="close" title="Set up" onClose={vi.fn()} leftDisabled />);
    expect(screen.getByRole("button", { name: "Close" })).toBeDisabled();
  });

  it("back with onBack (setup's steps): Back calls it instead of leaving the page", () => {
    const onBack = vi.fn();
    back.mockReset();
    render(<ScreenHeader kind="back" title="Set up" subtitle="Step 2 of 3" onBack={onBack} />);
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(onBack).toHaveBeenCalledOnce();
    expect(back).not.toHaveBeenCalled();
  });

  it("close: a round Close on the left", () => {
    const onClose = vi.fn();
    render(<ScreenHeader kind="close" title="Add expense" onClose={onClose} />);
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("trip: flag and name centred with the ⋯ on the right", () => {
    const { container } = render(<ScreenHeader kind="trip" title="🇹🇼 Taiwan" action={<IconButton icon="more" label="Trip options" onClick={() => {}} />} />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Taiwan");
    expect(screen.getByRole("button", { name: "Trip options" })).toBeInTheDocument();
    expect(container.querySelector("[data-header-spacer]")).toBeNull();
  });
});
