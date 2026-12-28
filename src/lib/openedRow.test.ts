import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { keepOpened, openedRow } from "./openedRow";

describe("openedRow", () => {
  beforeEach(() => vi.useFakeTimers({ toFake: ["performance"] }));
  afterEach(() => vi.useRealTimers());

  it("gives back what the tapped row showed, for the screen it opened, whatever its query", () => {
    keepOpened("/expenses/1?returnTo=%2Fexpenses", { name: "Tesco", pence: 1250 });
    expect(openedRow("/expenses/1")).toEqual({ name: "Tesco", pence: 1250 });
  });

  it("knows nothing about a screen opened another way", () => {
    keepOpened("/expenses/1", { name: "Tesco" });
    expect(openedRow("/expenses/2")).toBeNull();
  });

  it("forgets a tap from a while ago, so a changed amount never shows its old figure", () => {
    keepOpened("/expenses/1", { name: "Tesco" });
    vi.advanceTimersByTime(6000);
    expect(openedRow("/expenses/1")).toBeNull();
  });
});
