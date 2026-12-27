import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BottomSheet } from "./BottomSheet";
import { stubLeaving } from "./testing";

describe("BottomSheet", () => {
  it("renders into document.body, outside its parent", () => {
    const { container } = render(
      <div className="whitespace-nowrap overflow-hidden">
        <BottomSheet title="Check this one" open onClose={() => {}} dismiss="done">
          <p>Content</p>
        </BottomSheet>
      </div>,
    );
    const dialog = screen.getByRole("dialog", { name: "Check this one" });
    expect(container.contains(dialog)).toBe(false);
    expect(dialog.closest("body")).toBe(document.body);
    expect(document.body.contains(dialog)).toBe(true);
  });

  it("radius 24 on top, a handle, the title 20/600, over a scrim", () => {
    render(
      <BottomSheet title="Check this one" open onClose={() => {}} dismiss="none">
        <p>Content</p>
      </BottomSheet>,
    );
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveClass("rounded-t-sheet", "bg-card");
    expect(dialog.querySelector("[data-handle]")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Check this one" })).toHaveClass("text-title", "font-semibold");
    expect(document.querySelector("[data-scrim]")).toHaveClass("bg-scrim");
  });

  it("is not there when closed", () => {
    render(<BottomSheet title="X" open={false} onClose={() => {}} dismiss="none">x</BottomSheet>);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("Done is a text action, 16/600 in brand, with a 44 × 64 tap area (R76, D6)", () => {
    render(<BottomSheet title="X" open onClose={() => {}} dismiss="done">x</BottomSheet>);
    const done = screen.getByRole("button", { name: "Done" });
    expect(done).toHaveClass("h-icon-button", "min-w-sheet-action", "text-row", "font-semibold", "text-accent-fg");
    expect(done.className).not.toMatch(/\bbg-/);
  });

  it("Done, Cancel or nothing in the header; the scrim and Escape close it", () => {
    const onClose = vi.fn();
    const { rerender } = render(<BottomSheet title="X" open onClose={onClose} dismiss="done">x</BottomSheet>);
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    rerender(<BottomSheet title="X" open onClose={onClose} dismiss="cancel">x</BottomSheet>);
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    rerender(<BottomSheet title="X" open onClose={onClose} dismiss="none">x</BottomSheet>);
    expect(screen.queryByRole("button", { name: /Done|Cancel/ })).toBeNull();
    fireEvent.click(document.querySelector("[data-scrim]")!);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(4);
  });
});

describe("BottomSheet as a confirmation", () => {
  it("is an alertdialog when it asks before something can't be taken back (E7 Delete)", () => {
    render(
      <BottomSheet title="Delete Netflix?" open onClose={() => {}} dismiss="none" role="alertdialog">
        <p>No more payments will be added.</p>
      </BottomSheet>,
    );
    expect(screen.getByRole("alertdialog", { name: "Delete Netflix?" })).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("BottomSheet description", () => {
  it("is announced with the sheet (aria-describedby)", () => {
    render(
      <BottomSheet title="Delete Netflix?" open onClose={() => {}} dismiss="none" role="alertdialog" description="Payments already added stay.">
        <p>Buttons</p>
      </BottomSheet>,
    );
    expect(screen.getByRole("alertdialog")).toHaveAccessibleDescription("Payments already added stay.");
  });
});

describe("BottomSheet motion (R143, Motion 1B)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    document.querySelectorAll("[data-leaving]").forEach((el) => el.remove());
  });
  const sheet = (open: boolean) => (
    <BottomSheet title="Paid from" open={open} onClose={() => {}} dismiss="done">
      <p>Rainy day</p>
    </BottomSheet>
  );
  const copy = () => document.querySelector("[data-leaving]");

  it("slides up as the screen dims, and neither moves with reduced motion", () => {
    render(sheet(true));
    expect(screen.getByRole("dialog")).toHaveClass("animate-sheet-in", "motion-reduce:animate-none");
    expect(document.querySelector("[data-scrim]")).toHaveClass("animate-sheet-scrim-in", "motion-reduce:animate-none");
  });

  it("closed by its screen, it is gone at once and a copy slides down", async () => {
    const end = stubLeaving();
    const { rerender } = render(sheet(true));
    rerender(sheet(false));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.querySelector("[data-scrim]")).toBeNull();
    expect(copy()).toHaveTextContent("Rainy day");
    expect(copy()!.querySelector(".animate-sheet-out")).not.toBeNull();
    expect(copy()!.querySelector(".animate-sheet-scrim-out")).not.toBeNull();
    await end();
    expect(copy()).toBeNull();
  });

  it("does the same when its screen simply removes it", () => {
    stubLeaving();
    const { rerender } = render(sheet(true));
    rerender(<p>Screen</p>);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(copy()).toHaveTextContent("Rainy day");
  });

  it("the copy stays scrolled to where the sheet was", () => {
    stubLeaving();
    // jsdom lays nothing out, so it never scrolls: keep what each element is set to.
    const tops = new WeakMap<Element, number>();
    vi.spyOn(Element.prototype, "scrollTop", "get").mockImplementation(function (this: Element) {
      return tops.get(this) ?? 0;
    });
    vi.spyOn(Element.prototype, "scrollTop", "set").mockImplementation(function (this: Element, top: number) {
      tops.set(this, top);
    });
    const { rerender } = render(sheet(true));
    const panel = screen.getByRole("dialog");
    panel.scrollTop = 120;
    fireEvent.scroll(panel);
    rerender(sheet(false));
    expect(copy()!.querySelector(".animate-sheet-out")!.scrollTop).toBe(120);
  });

  it("takes focus without scrolling the page to a sheet still below it", () => {
    const focus = vi.spyOn(HTMLElement.prototype, "focus");
    render(sheet(true));
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
  });
});
