import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

let trail: typeof import("./trail");
const go = (path: string) => window.history.pushState(null, "", path);
/** The browser's back or forward: the address changes, then popstate. */
const pop = (path: string) => {
  native.replace.call(window.history, null, "", path);
  window.dispatchEvent(new PopStateEvent("popstate"));
};
const EXPENSE = "/expenses/11111111-1111-4111-8111-111111111111";
const native = { push: History.prototype.pushState, replace: History.prototype.replaceState };

beforeEach(async () => {
  window.history.pushState = native.push;
  window.history.replaceState = native.replace;
  native.replace.call(window.history, null, "", "/budget");
  vi.resetModules();
  trail = await import("./trail");
  const listen = vi.spyOn(window, "addEventListener");
  trail.watchTrail();
  const heard = listen.mock.calls.map(([type, on]) => [type, on] as const);
  listen.mockRestore();
  // Each test has its own trail: the last one's stops listening.
  return () => heard.forEach(([type, on]) => window.removeEventListener(type, on));
});

describe("stepsBackTo (R151): how far back the place you came from is", () => {
  it("one step to the screen just before, whatever its query", () => {
    go("/budget?tab=debts");
    go("/budget/abc");
    expect(trail.stepsBackTo("/budget")).toBe(1);
    expect(trail.stepsBackTo("/budget?tab=saving")).toBe(1);
  });

  it("over the screens opened from it: a category, an expense in it, saved", () => {
    go("/budget/abc");
    go(EXPENSE);
    go("/budget/abc");
    expect(trail.stepsBackTo("/budget")).toBe(3);
  });

  it("0 when you came from somewhere else, or opened the page straight from a link", () => {
    expect(trail.stepsBackTo("/expenses")).toBe(0);
    go("/expenses");
    go("/budget/abc");
    expect(trail.stepsBackTo("/budget")).toBe(0);
  });

  it("follows the browser's own back and forward", () => {
    go("/budget/abc");
    pop("/budget");
    expect(trail.stepsBackTo("/budget")).toBe(0);
    pop("/budget/abc");
    expect(trail.stepsBackTo("/budget")).toBe(1);
  });

  it("a changed address is the same step", () => {
    window.history.replaceState(null, "", "/budget?tab=saving");
    go("/budget/funds/1");
    expect(trail.stepsBackTo("/budget")).toBe(1);
  });

  it("forgets when it can't tell which way the browser went", () => {
    go("/budget/abc");
    pop("/settings");
    expect(trail.stepsBackTo("/budget")).toBe(0);
  });

  it("follows a jump of several steps", () => {
    go("/budget/abc");
    go(EXPENSE);
    go("/budget/abc");
    trail.jumpBack(3);
    pop("/budget");
    go("/budget/def");
    expect(trail.stepsBackTo("/budget")).toBe(1);
  });
});

describe("your place on a screen (R151)", () => {
  let top = 0;
  let tall = 2000;
  const scrollTo = vi.fn((_x: number, y: number) => (top = Math.min(y, tall - 800)));
  const scroll = (y: number) => {
    top = y;
    window.dispatchEvent(new Event("scroll"));
  };

  beforeEach(() => {
    vi.useFakeTimers();
    [top, tall] = [0, 2000];
    scrollTo.mockClear();
    vi.stubGlobal("scrollTo", scrollTo);
    vi.stubGlobal("innerHeight", 800);
    vi.spyOn(window, "scrollY", "get").mockImplementation(() => top);
    vi.spyOn(document.documentElement, "scrollHeight", "get").mockImplementation(() => tall);
    scroll(600);
    go("/budget/abc");
    scroll(0);
  });
  afterEach(() => {
    vi.runAllTimers();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("waits for a screen that is still loading to be long enough, then returns to your place", () => {
    tall = 900;
    pop("/budget");
    scroll(100);
    vi.advanceTimersByTime(500);
    expect(scrollTo).not.toHaveBeenCalled();
    tall = 2000;
    vi.advanceTimersByTime(50);
    expect(top).toBe(600);
  });

  it("leaves the page alone once you touch it", () => {
    tall = 900;
    pop("/budget");
    vi.advanceTimersByTime(50);
    window.dispatchEvent(new Event("touchstart"));
    tall = 2000;
    vi.advanceTimersByTime(500);
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it("gives up on a screen that has become shorter", () => {
    tall = 900;
    pop("/budget");
    vi.advanceTimersByTime(6000);
    tall = 2000;
    vi.advanceTimersByTime(500);
    expect(scrollTo).not.toHaveBeenCalled();
  });
});
