import { fireEvent, render, screen } from "@testing-library/react";
import { Activity } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { forgetSeen } from "./lastSeen";
import { Money } from "./Money";
import { ProgressBar } from "./ProgressBar";
import { stubLeaving } from "./testing";

const fill = () => document.querySelector<HTMLElement>("[data-fill]")!;
const Bar = ({ at, of = "grocery" }: { at: number; of?: string }) => <ProgressBar valuePercent={at} size="row" remember={of} />;

beforeEach(forgetSeen);
afterEach(() => {
  vi.restoreAllMocks();
  document.querySelectorAll("[data-leaving]").forEach((el) => el.remove());
});

describe("a progress bar moves only when its amount changed (R147, Motion 5B)", () => {
  it("is simply right the first time", () => {
    render(<Bar at={60} />);
    expect(fill().style.width).toBe("60%");
    expect(fill()).not.toHaveClass("animate-bar-move");
  });

  it("slides from where you last saw it, on the same screen or after coming back", () => {
    const first = render(<Bar at={60} />);
    first.rerender(<Bar at={75} />);
    expect(fill()).toHaveClass("animate-bar-move", "motion-reduce:animate-none");
    expect(fill().style.getPropertyValue("--bar-move-from")).toBe("60%");
    // The width has its own name: --bar-from is the bar's starting colour, and a width there blanks the gradient.
    expect(fill().style.getPropertyValue("--bar-from")).toBe("");
    expect(fill().style.width).toBe("75%");
    first.unmount();
    render(<Bar at={90} />);
    expect(fill()).toHaveClass("animate-bar-move");
    expect(fill().style.getPropertyValue("--bar-move-from")).toBe("75%");
  });

  it("stays still when nothing changed, for another bar, and once it has moved", () => {
    const first = render(<Bar at={60} />);
    first.unmount();
    const second = render(<Bar at={60} />);
    expect(fill()).not.toHaveClass("animate-bar-move");
    second.unmount();
    const other = render(<Bar at={20} of="transport" />);
    expect(fill()).not.toHaveClass("animate-bar-move");
    other.unmount();
    render(<Bar at={70} />);
    fireEvent(fill(), new Event("animationend"));
    expect(fill()).not.toHaveClass("animate-bar-move");
  });

  it("over its limit, it doesn't move past full", () => {
    const { rerender } = render(<Bar at={110} />);
    rerender(<Bar at={130} />);
    expect(fill()).not.toHaveClass("animate-bar-move");
  });

  it("moves when Next shows a kept screen again with a new amount", () => {
    const kept = (mode: "visible" | "hidden", at: number) => (
      <Activity mode={mode}>
        <Bar at={at} />
      </Activity>
    );
    const { rerender } = render(kept("visible", 60));
    rerender(kept("hidden", 60));
    rerender(kept("hidden", 75));
    rerender(kept("visible", 75));
    expect(fill()).toHaveClass("animate-bar-move");
  });

  it("a bar with nothing to remember never moves", () => {
    const { rerender } = render(<ProgressBar valuePercent={10} size="row" />);
    rerender(<ProgressBar valuePercent={80} size="row" />);
    expect(fill()).not.toHaveClass("animate-bar-move");
  });
});

describe("a big amount fades to its new value (R149, Motion 8B)", () => {
  const Amount = ({ pence }: { pence: number }) => <Money pence={pence} size="card" remember="budget" />;

  it("the old amount fades out in place as the new one fades in", async () => {
    const end = stubLeaving();
    const { rerender } = render(<Amount pence={31240} />);
    rerender(<Amount pence={30000} />);
    expect(screen.getByText("£300.00")).toHaveClass("animate-amount-in", "motion-reduce:animate-none");
    const old = document.querySelector("[data-leaving]")!;
    expect(old).toHaveTextContent("£312.40");
    expect(old).toHaveClass("animate-amount-out", "absolute", "text-amount-card");
    expect(old).toHaveAttribute("aria-hidden", "true");
    await end();
    expect(document.querySelector("[data-leaving]")).toBeNull();
  });

  it("simply shows the amount the first time, and when it hasn't changed", () => {
    stubLeaving();
    const first = render(<Amount pence={31240} />);
    first.unmount();
    render(<Amount pence={31240} />);
    expect(screen.getByText("£312.40")).not.toHaveClass("animate-amount-in");
    expect(document.querySelector("[data-leaving]")).toBeNull();
  });

  it("an amount and a bar with the same name don't mix up what they remember", () => {
    stubLeaving();
    const card = (pence: number, at: number) => (
      <>
        <Money pence={pence} size="card" remember="left" />
        <ProgressBar valuePercent={at} size="summary" remember="left" />
      </>
    );
    const { rerender } = render(card(200000, 0));
    expect(fill()).not.toHaveClass("animate-bar-move");
    rerender(card(150000, 25));
    expect(fill().style.getPropertyValue("--bar-move-from")).toBe("0%");
    expect(document.querySelector("[data-leaving]")).toHaveTextContent("£2,000.00");
  });

  it("the starts-short roll keeps the stage to itself", () => {
    stubLeaving();
    const { rerender } = render(<Amount pence={31240} />);
    rerender(<Money pence={30000} size="card" remember="budget" rollFrom={31240} />);
    expect(document.querySelector("[data-leaving]")).toBeNull();
  });
});
