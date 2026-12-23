import { describe, expect, it } from "vitest";
import { costKind } from "./costKind";

describe("costKind", () => {
  it("travel, a stay, or nothing", () => {
    expect(costKind("Flights")).toBe("travel");
    expect(costKind("EVA Air flight")).toBe("travel");
    expect(costKind("Hotel Gracery")).toBe("stay");
    expect(costKind("民宿")).toBe("stay");
    expect(costKind("Transport")).toBeNull();
    expect(costKind("Visa")).toBeNull();
  });
});
