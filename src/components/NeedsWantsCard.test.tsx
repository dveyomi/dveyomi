import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { enGB } from "@/i18n/messages/en-GB";
import { NeedsWantsCard } from "./Analytics";

// Needs and wants (B7e, 26 Dec): two meters, not a split. Each uses the brand gradient; past its guide line it turns red.
const kinds = new Map<string, "need" | "want">([["rent", "need"], ["fun", "want"]]);
const names = new Map([["rent", "Rent"], ["fun", "Eating out"]]);
const card = (rent: number, fun: number) =>
  render(
    <NeedsWantsCard
      summary={{ totalPence: rent + fun, categories: [{ categoryId: "rent", pence: rent, percent: 0 }, { categoryId: "fun", pence: fun, percent: 0 }] }}
      kinds={kinds}
      names={names}
      incomePence={100000}
    />,
  );
const fills = () => [...document.querySelectorAll("[data-fill]")];

describe("NeedsWantsCard bars", () => {
  it("under their guides, Needs and Wants both use the brand gradient", () => {
    card(31000, 12000);
    expect(screen.getByRole("heading", { name: enGB.expenseForm.needs })).toBeInTheDocument();
    for (const f of fills()) {
      expect(f).toHaveClass("bg-linear-to-r", "from-bar-from", "to-bar-to");
      expect(f).toHaveAttribute("data-drawn", "progress-gradient");
    }
  });

  it("a side past its guide line turns red; the other keeps the gradient", () => {
    card(31000, 33000);
    const [needs, wants] = fills();
    expect(needs).toHaveClass("from-bar-from");
    expect(wants).toHaveClass("bg-danger-fg");
    expect(wants).not.toHaveClass("from-bar-from");
  });
});
