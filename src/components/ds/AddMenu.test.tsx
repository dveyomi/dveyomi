import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AddMenu } from "./AddMenu";

describe("AddMenu", () => {
  it("is nothing when closed", () => {
    render(<AddMenu open={false} onClose={() => {}} />);
    expect(screen.queryByRole("group")).toBeNull();
  });

  it("stacks Import from a file, Add manually, Add by voice, top to bottom (C1, R41), over a scrim that covers the nav", () => {
    render(<AddMenu open onClose={() => {}} />);
    const menu = screen.getByRole("group", { name: "Add" });
    const links = within(menu).getAllByRole("link");
    expect(links.map((a) => a.textContent)).toEqual(["Import from a file", "Add manually", "Add by voice"]);
    expect(links.map((a) => a.getAttribute("href"))).toEqual(["/settings/import", "/expenses/new", "/expenses/voice"]);
    for (const a of links) expect(a).toHaveClass("h-picker", "rounded-pill", "bg-card", "whitespace-nowrap");
    const scrim = document.querySelector("[data-scrim]")!;
    expect(scrim).toHaveClass("fixed", "inset-0", "bg-scrim");
    expect(document.body.contains(menu)).toBe(true);
  });

  it("on a trip shows the same three, Add manually reading Add to Taiwan trip (CT1, H3-3's note, R31)", () => {
    render(<AddMenu open onClose={() => {}} trip="Taiwan" />);
    const links = within(screen.getByRole("group", { name: "Add" })).getAllByRole("link");
    expect(links.map((a) => a.textContent)).toEqual(["Import from a file", "Add to Taiwan trip", "Add by voice"]);
    expect(links[1]).toHaveAttribute("href", "/expenses/new");
  });

  it("the scrim, the × and Escape close it", () => {
    const onClose = vi.fn();
    render(<AddMenu open onClose={onClose} />);
    fireEvent.click(document.querySelector("[data-scrim]")!);
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(3);
  });
});
