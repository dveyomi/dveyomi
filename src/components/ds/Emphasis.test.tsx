import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Emphasis } from "./Emphasis";

describe("Emphasis", () => {
  it("sets the named part in 600 and leaves the rest as it is", () => {
    const { container } = render(<Emphasis text="Set aside £300 a month to have it all by 4 Apr" bold="£300 a month" />);
    expect(container.querySelector("b")).toHaveTextContent("£300 a month");
    expect(container.querySelector("b")).toHaveClass("font-semibold");
    expect(container).toHaveTextContent("Set aside £300 a month to have it all by 4 Apr");
  });
  it("with a part that isn't there, it's the plain text", () => {
    const { container } = render(<Emphasis text="Plain" bold="Gone" />);
    expect(container.querySelector("b")).toBeNull();
  });
});

describe("Emphasis with two parts (H1-11)", () => {
  it("sets each in 600, in order", () => {
    const { container } = render(<Emphasis text="Spending money goes from £1,400 to £950, so about £63 a day." bold={["£1,400 to £950", "£63 a day"]} />);
    expect([...container.querySelectorAll("b")].map((b) => b.textContent)).toEqual(["£1,400 to £950", "£63 a day"]);
    expect(container).toHaveTextContent("Spending money goes from £1,400 to £950, so about £63 a day.");
  });
});
