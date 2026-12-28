import { describe, expect, it } from "vitest";
import { slideBetween } from "./screenSlide";

const ID = "11111111-1111-4111-8111-111111111111";

describe("which way a screen slides (R150, Motion 7B)", () => {
  it.each([
    ["/budget", `/budget/${ID}`],
    ["/expenses", "/expenses/all"],
    ["/expenses", "/expenses/new"],
    ["/expenses/trips", `/expenses/trips/${ID}`],
    [`/expenses/trips/${ID}`, "/expenses/new"],
    [`/budget/${ID}`, `/expenses/${ID}`],
    [`/budget/funds/${ID}`, `/budget/funds/${ID}/edit`],
    ["/budget", `/expenses/trips/${ID}`],
    ["/budget", "/review"],
    ["/settings", "/settings/help"],
  ])("%s → %s goes in, and the other way is back", (from, to) => {
    expect(slideBetween(from, to)).toBe("in");
    expect(slideBetween(to, from)).toBe(to.startsWith("/expenses/trips/") && from === "/budget" ? null : "back");
  });

  it.each([
    ["/budget", "/expenses"],
    ["/settings", "/budget"],
    ["/expenses/all", "/budget"],
    [`/budget/${ID}`, "/settings"],
    ["/budget", "/budget"],
  ])("%s → %s is a change of tab, or none: no slide", (from, to) => {
    expect(slideBetween(from, to)).toBeNull();
  });
});
