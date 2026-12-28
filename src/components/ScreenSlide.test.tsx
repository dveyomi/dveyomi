import { render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { forgetSeen, ProgressBar } from "@/components/ds";
import { ScreenSlide } from "./ScreenSlide";

const nav = vi.hoisted(() => ({ path: "/budget" }));
vi.mock("next/navigation", () => ({ usePathname: () => nav.path }));

/** A phone; `matches` says which other media queries hold. */
const media = (...matches: string[]) => vi.stubGlobal("matchMedia", (q: string) => ({ matches: matches.some((m) => q.includes(m)) }));
const slide = () => document.documentElement.dataset.slide;

function go(...paths: string[]) {
  nav.path = paths[0];
  const view = render(<ScreenSlide />);
  for (const path of paths.slice(1)) {
    nav.path = path;
    view.rerender(<ScreenSlide />);
  }
  return view;
}

beforeEach(() => {
  vi.useFakeTimers();
  media();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  delete document.documentElement.dataset.slide;
});

describe("ScreenSlide (R150, Motion 7B)", () => {
  it("says which way the screen goes while it slides, then stops saying it", () => {
    go("/budget", "/budget/categories/new");
    expect(slide()).toBe("in");
    vi.advanceTimersByTime(1000);
    expect(slide()).toBeUndefined();
  });

  it("goes back the other way", () => {
    go("/budget", "/budget/edit", "/budget");
    expect(slide()).toBe("back");
  });

  it("asks the browser for nothing until the first slide, so a page loads as before", () => {
    const view = go("/budget");
    expect(view.container).toBeEmptyDOMElement();
    nav.path = "/budget/edit";
    view.rerender(<ScreenSlide />);
    expect(view.container).not.toBeEmptyDOMElement();
  });

  it("does nothing on opening the app, or on a change of tab", () => {
    go("/budget/edit");
    expect(slide()).toBeUndefined();
    go("/budget", "/expenses");
    expect(slide()).toBeUndefined();
  });

  it.each(["prefers-reduced-motion", "min-width: 768px"])("does nothing with %s", (query) => {
    media(query);
    go("/budget", "/budget/edit");
    expect(slide()).toBeUndefined();
  });

  it("a bar that changed waits for the screen to land", () => {
    forgetSeen();
    const bar = (at: number) => <ProgressBar valuePercent={at} size="row" remember="x" />;
    const view = render(bar(10));
    go("/budget/edit", "/budget");
    view.rerender(bar(50));
    const fill = document.querySelector<HTMLElement>("[data-fill]")!;
    expect(fill.style.animationDelay).toBe("var(--motion-screen)");
    vi.advanceTimersByTime(1000);
    view.rerender(bar(70));
    expect(fill.style.animationDelay).toBe("");
  });
});
