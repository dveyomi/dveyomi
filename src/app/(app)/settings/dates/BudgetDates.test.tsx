import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { savePaySettings, push, refresh } = vi.hoisted(() => ({ savePaySettings: vi.fn(), push: vi.fn(), refresh: vi.fn() }));
vi.mock("../settingsActions", () => ({ savePaySettings }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh, back: vi.fn() }) }));

import { BudgetDates } from "./BudgetDates";
import { monthlyOn } from "@/lib/calc";
import { BANK_HOLIDAYS } from "@/test/bankHolidays";

// Calendar maths on fixed dates: the screen only shows dates; saving is mocked.
const props = {
  today: "2026-12-01",
  pay: { ...monthlyOn(24), nonworking: "before" as const, region: "england-and-wales" as const, overrides: { 12: 20 } },
  holidays: BANK_HOLIDAYS,
  stored: [],
  currency: "GBP" as const,
};

beforeEach(() => {
  savePaySettings.mockReset().mockResolvedValue({ ok: true });
  push.mockReset();
});

describe("Budget dates (I6)", () => {
  it("the three ways to be paid, the day, the rule, the region, December on the 20th and the line", () => {
    render(<BudgetDates {...props} />);
    expect(screen.getByRole("heading", { name: "Budget dates", level: 1 })).toBeInTheDocument();
    const group = screen.getByRole("radiogroup", { name: "Each budget starts" });
    expect(within(group).getByRole("radio", { name: /On a date each month/ })).toHaveAttribute("aria-checked", "true");
    expect(within(group).getByText("The 24th, when you get paid")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Day of the month 24th" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Weekend or bank holiday Day before" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Bank holidays England and Wales" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "December 20th" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add a month" })).toBeInTheDocument();
    expect(screen.getByText(/Your next budget starts/).closest("div")).toHaveTextContent(
      "Your next budget starts Fri 18 Dec: December pay is on the 20th, which is a Sunday. It runs to Thu 21 Jan, as 24 Jan is a Sunday and January’s pay comes on Fri 22 Jan.",
    );
  });

  it("I6: the rule and region labels are never cut (wideLabel), as the board shows them in full", () => {
    render(<BudgetDates {...props} />);
    for (const name of [/^Weekend or bank holiday/, /^Bank holidays/]) {
      const label = screen.getByRole("button", { name }).querySelector("[data-row-label]");
      expect(label, String(name)).toHaveClass("min-w-label");
      expect(label).not.toHaveClass("w-label");
    }
  });

  it("I6s: the rule sheet shows what each choice does to the next payday", () => {
    render(<BudgetDates {...props} />);
    fireEvent.click(screen.getByRole("button", { name: /^Weekend or bank holiday/ }));
    const sheet = screen.getByRole("dialog", { name: "If payday isn’t a working day" });
    expect(within(sheet).getByRole("radio", { name: /The working day before/ })).toHaveTextContent("Sun 20 Dec → Fri 18 Dec · most employers");
    expect(within(sheet).getByRole("radio", { name: /The working day after/ })).toHaveTextContent("Sun 20 Dec → Mon 21 Dec");
    expect(within(sheet).getByRole("radio", { name: /Don’t move it/ })).toHaveTextContent("Start on the date, even at a weekend");
    fireEvent.click(within(sheet).getByRole("radio", { name: /The working day after/ }));
    fireEvent.click(within(sheet).getByRole("button", { name: "Done" }));
    expect(screen.getByRole("button", { name: "Weekend or bank holiday Day after" })).toBeInTheDocument();
  });

  it("the last working day hides the day and the months; every 4 weeks asks for a payday", () => {
    render(<BudgetDates {...props} />);
    fireEvent.click(screen.getByRole("radio", { name: /On the last working day/ }));
    expect(screen.queryByRole("button", { name: /^Day of the month/ })).toBeNull();
    expect(screen.queryByText("Months paid on a different day")).toBeNull();
    fireEvent.click(screen.getByRole("radio", { name: /Every 4 weeks/ }));
    expect(screen.getByRole("button", { name: /^A payday/ })).toBeInTheDocument();
  });

  it("Save sends the settings and goes back to Settings", async () => {
    render(<BudgetDates {...props} />);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Save" })));
    expect(savePaySettings).toHaveBeenCalledWith(props.pay);
    expect(push).toHaveBeenCalledWith("/settings");
  });

  it("not in pounds: no bank holidays row", () => {
    render(<BudgetDates {...props} currency="TWD" />);
    expect(screen.queryByRole("button", { name: /^Bank holidays/ })).toBeNull();
  });

  it("a month paid on another day can be removed", () => {
    render(<BudgetDates {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "December 20th" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Remove December" }));
    expect(screen.queryByRole("button", { name: "December 20th" })).toBeNull();
  });
});
