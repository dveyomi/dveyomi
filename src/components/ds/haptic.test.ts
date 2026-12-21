import { afterEach, describe, expect, it, vi } from "vitest";
import { haptic } from "./haptic";

const reduced = (on: boolean) =>
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: on && query === "(prefers-reduced-motion: reduce)", media: query }));

describe("haptic", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    Reflect.deleteProperty(navigator, "vibrate");
  });

  it("buzzes 10 ms where the browser can", () => {
    const vibrate = vi.fn(() => true);
    Object.defineProperty(navigator, "vibrate", { value: vibrate, configurable: true });
    reduced(false);
    haptic();
    expect(vibrate).toHaveBeenCalledWith(10);
  });

  it("stays still with prefers-reduced-motion (MX7: none of the motion runs)", () => {
    const vibrate = vi.fn(() => true);
    Object.defineProperty(navigator, "vibrate", { value: vibrate, configurable: true });
    reduced(true);
    haptic();
    expect(vibrate).not.toHaveBeenCalled();
  });
});
