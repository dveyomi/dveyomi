import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { arrived, slideBack } from "./slideBack";

type Doc = { startViewTransition?: unknown };
let taken: Promise<void> | undefined;
const start = vi.fn((update: () => Promise<void>) => {
  taken = update();
  return { finished: taken, ready: Promise.resolve() };
});

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  (document as unknown as Doc).startViewTransition = start;
  start.mockClear();
});
afterEach(async () => {
  await vi.runAllTimersAsync();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  delete (document as unknown as Doc).startViewTransition;
});

describe("slideBack (R150, R151)", () => {
  it("goes back inside a slide, and the slide starts once the old screen is back", async () => {
    const go = vi.fn();
    const done = vi.fn();
    slideBack(go);
    void taken!.then(done);
    expect(go).toHaveBeenCalledOnce();
    await Promise.resolve();
    expect(done).not.toHaveBeenCalled();
    arrived();
    await vi.advanceTimersByTimeAsync(1);
    expect(done).toHaveBeenCalledOnce();
  });

  it("never leaves the screen frozen if the old screen doesn't come", async () => {
    const done = vi.fn();
    slideBack(vi.fn());
    void taken!.then(done);
    await vi.advanceTimersByTimeAsync(500);
    expect(done).toHaveBeenCalledOnce();
  });

  it("a second tap before it arrives does nothing", () => {
    const go = vi.fn();
    slideBack(go);
    slideBack(go);
    expect(go).toHaveBeenCalledOnce();
  });

  it("just goes back with reduced motion, on a wide screen, or in a browser that can't slide", () => {
    const go = vi.fn();
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    slideBack(go);
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    delete (document as unknown as Doc).startViewTransition;
    slideBack(go);
    expect(go).toHaveBeenCalledTimes(2);
    expect(start).not.toHaveBeenCalled();
  });
});
