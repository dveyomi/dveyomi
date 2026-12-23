import { describe, expect, it } from "vitest";
import { leftoverTargets } from "./totals";

describe("leftoverTargets (H4-2)", () => {
  const fund = (id: string, name: string, kind: "saving" | "trip") => ({ id, name, kind });
  it("Emergency savings first, then the other saving funds, then other trips' pots; never the trip's own", () => {
    const funds = [fund("j", "Japan", "trip"), fund("h", "House", "saving"), fund("t", "Taiwan", "trip"), fund("e", "Emergency savings", "saving")];
    expect(leftoverTargets(funds, "t").map((f) => f.id)).toEqual(["e", "h", "j"]);
  });
  it("another trip's pot is never first, so never Suggested", () => {
    expect(leftoverTargets([fund("j", "Japan", "trip"), fund("t", "Taiwan", "trip")], "t")).toEqual([{ id: "j", name: "Japan", kind: "trip" }]);
  });
});
