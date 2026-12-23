import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { NumberedRow } from "./NumberedRow";

describe("NumberedRow (H3-15)", () => {
  it("a 52 field row: the number in a 22 accent circle, the name, and the value in Ink 2", () => {
    render(
      <ul>
        <NumberedRow n={2} name="Chiang Mai" value="7 Mar →" />
      </ul>,
    );
    const row = screen.getByRole("listitem");
    expect(row).toHaveTextContent("2Chiang Mai7 Mar →");
    expect(row.className).toContain("min-h-picker");
    expect(row.className).toContain("border-border-field");
    const badge = screen.getByText("2");
    expect(badge.className).toContain("size-5.5");
    expect(badge.className).toContain("bg-accent-tint");
    expect(badge.className).toContain("text-accent-tint-ink");
    expect(screen.getByText("7 Mar →").className).toContain("text-muted");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("can have a remove action at its end, named for the row", () => {
    const onRemove = vi.fn();
    render(
      <ul>
        <NumberedRow n={1} name="Bangkok" value="1–6 Mar" remove={{ label: "Remove Bangkok", onClick: onRemove }} />
      </ul>,
    );
    expect(screen.getByRole("listitem")).toHaveTextContent("1Bangkok1–6 Mar");
    fireEvent.click(screen.getByRole("button", { name: "Remove Bangkok" }));
    expect(onRemove).toHaveBeenCalledOnce();
  });
});
