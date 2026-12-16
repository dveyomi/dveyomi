import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { BottomSheet } from "./BottomSheet";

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

  it("Done is a text action, 15/600 in brand, with a 44 × 64 tap area (R76, D6)", () => {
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
