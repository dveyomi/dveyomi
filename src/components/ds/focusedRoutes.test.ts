import { describe, expect, it } from "vitest";
import { isFocusedRoute } from "./focusedRoutes";

describe("isFocusedRoute", () => {
  it("hides the bottom bar on every full-screen form, so it never covers Save", () => {
    for (const path of ["/expenses/new", "/expenses/trips/new", "/expenses/cash/new", "/expenses/cash/0f6b2a4e-1c2d-4e5f-8a9b-0c1d2e3f4a5b", "/budget/categories/new", "/budget/funds/new", "/budget/funds/0f6b2a4e-1c2d-4e5f-8a9b-0c1d2e3f4a5b/edit", "/budget/debts/new", "/budget/debts/0f6b2a4e-1c2d-4e5f-8a9b-0c1d2e3f4a5b/edit", "/budget/edit", "/budget/cover", "/budget/move", "/budget/funds/0f6b2a4e-1c2d-4e5f-8a9b-0c1d2e3f4a5b/trip", "/review", "/review/split", "/expenses/recurring/new", "/expenses/recurring/0f6b2a4e-1c2d-4e5f-8a9b-0c1d2e3f4a5b", "/settings/dates", "/expenses/trips/0f6b2a4e-1c2d-4e5f-8a9b-0c1d2e3f4a5b/before"])
      expect(isFocusedRoute(path), path).toBe(true);
    for (const path of ["/expenses", "/expenses/recurring", "/expenses/trips", "/expenses/cash", "/budget", "/budget/debts/0f6b2a4e-1c2d-4e5f-8a9b-0c1d2e3f4a5b", "/settings", "/settings/language"]) expect(isFocusedRoute(path), path).toBe(false);
  });
});
