import { beforeEach, describe, expect, it, vi } from "vitest";
import { keepPlanRows, planRows } from "./planRows";

describe("how many read-only rows Edit budget last had", () => {
  beforeEach(() => localStorage.clear());

  it("is none until it has been opened, then what it last had", () => {
    expect(planRows()).toBe(0);
    keepPlanRows(2);
    expect(planRows()).toBe(2);
  });

  it("ignores anything odd, and a browser that keeps nothing", () => {
    localStorage.setItem("pocket.planRows", "lots");
    expect(planRows()).toBe(0);
    localStorage.setItem("pocket.planRows", "9999");
    expect(planRows()).toBe(0);
    const get = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(planRows()).toBe(0);
    get.mockRestore();
  });
});
