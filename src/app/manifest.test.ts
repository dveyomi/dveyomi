import { describe, expect, it } from "vitest";
import manifest from "./manifest";

describe("web app manifest", () => {
  it("makes every page part of the home-screen app, so none opens in a Safari overlay", () => {
    const m = manifest();
    expect(m.scope).toBe("/");
    expect(m.display).toBe("standalone");
    expect(m.start_url).toBe("/budget");
  });
});
