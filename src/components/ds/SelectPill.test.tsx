import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { SelectPill } from "./SelectPill";

it("is a 44 pill naming the choice, with a down arrow, that opens its list", () => {
  const onOpen = vi.fn();
  render(<SelectPill icon="wallet" label="Paid with" value="Cash · TWD" onOpen={onOpen} />);
  const pill = screen.getByRole("button", { name: "Paid with Cash · TWD" });
  expect(pill).toHaveClass("h-segment", "rounded-pill", "border-border-control", "self-center", "max-w-full");
  expect(pill).toHaveAttribute("aria-haspopup", "dialog");
  expect(pill.querySelectorAll("svg")).toHaveLength(2);
  fireEvent.click(pill);
  expect(onOpen).toHaveBeenCalledOnce();
});
