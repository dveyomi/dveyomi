import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Icon, iconNames } from "./Icon";

describe("Icon", () => {
  it("draws every icon from Lucide, hidden from screen readers", () => {
    for (const name of iconNames) {
      const { container, unmount } = render(<Icon name={name} />);
      const svg = container.querySelector("svg")!;
      expect(svg.getAttribute("class"), name).toMatch(/\blucide\b/);
      expect(svg).toHaveAttribute("aria-hidden", "true");
      unmount();
    }
  });

  it("draws the ⋯ dots big enough to see, not hairline points", () => {
    const { container } = render(<Icon name="more" />);
    const svg = container.querySelector("svg")!;
    const dots = container.querySelectorAll("circle");
    expect(dots).toHaveLength(3);
    // Visible dot radius = circle radius + half the stroke.
    dots.forEach((c) => expect(Number(c.getAttribute("r")) + Number(svg.getAttribute("stroke-width")) / 2).toBeGreaterThanOrEqual(2));
  });
});

describe("feedback icons", () => {
  it("has bug and idea", () => {
    expect(iconNames).toEqual(expect.arrayContaining(["bug", "idea"]));
  });
});

describe("filled tab icons (R80)", () => {
  it("fills only the pie slice of the Expenses icon; the arc stays a line", () => {
    const { container } = render(<Icon name="pie-filled" />);
    const [arc, slice] = [...container.querySelectorAll("path")];
    expect(slice.getAttribute("fill")).toBe("currentColor");
    expect(arc.getAttribute("fill") ?? "none").toBe("none");
  });

  it("fills the gauge and the gear, with the needle and the hole cut out in the tint", () => {
    for (const name of ["gauge-filled", "settings-filled"] as const) {
      const { container, unmount } = render(<Icon name={name} />);
      expect(container.querySelector("path")!.getAttribute("fill"), name).toBe("currentColor");
      expect(container.querySelector(".fill-accent-tint, .stroke-accent-tint"), name).not.toBeNull();
      unmount();
    }
  });
});

describe("currencyIcon (16 Dec currencies)", () => {
  it("gives each home currency its own sign where Lucide has one, else the wallet", async () => {
    const { currencyIcon } = await import("./Icon");
    const { CURRENCY_CODES } = await import("@/lib/locale");
    const got = Object.fromEntries(CURRENCY_CODES.map((c) => [c, currencyIcon(c)]));
    expect(got).toEqual({ GBP: "pound", EUR: "euro", USD: "dollar", TWD: "wallet", JPY: "yen", NGN: "wallet" });
    for (const name of Object.values(got)) expect(iconNames).toContain(name);
  });
});

describe("recurring payment icons (E7, E8)", () => {
  it("has sliders, for Adjust balance and Balance adjusted (G2, G3)", () => {
    expect(iconNames).toContain("sliders");
  });

  it("has umbrella and chart-line, for F1's Emergency savings and Investment", () => {
    expect(iconNames).toEqual(expect.arrayContaining(["umbrella", "chart-line"]));
  });

  it("has pause, credit-card and tag", () => {
    expect(iconNames).toEqual(expect.arrayContaining(["pause", "credit-card", "tag"]));
  });
});

describe("import icons (C16)", () => {
  it("has file and question", () => {
    expect(iconNames).toEqual(expect.arrayContaining(["file", "question", "loader"]));
  });
});

describe("the toast's check (TS2)", () => {
  it("is drawn left to right from M4 12l5 5L20 6, 2.5 thick, so it can draw itself in", () => {
    const { container } = render(<Icon name="check-drawn" size="xs" />);
    const svg = container.querySelector("svg")!;
    expect(svg).toHaveAttribute("stroke-width", "2.5");
    const path = container.querySelector("path")!;
    expect(path).toHaveAttribute("d", "M4 12l5 5L20 6");
    expect(path).toHaveClass("check-draw");
  });
});
