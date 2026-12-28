import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { saveLanguage, saveCurrency, refresh } = vi.hoisted(() => ({ saveLanguage: vi.fn(), saveCurrency: vi.fn(), refresh: vi.fn() }));
vi.mock("../settingsActions", () => ({ saveLanguage, saveCurrency }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh, back: vi.fn() }) }));

import { LanguageCurrency } from "./LanguageCurrency";

beforeEach(() => {
  saveLanguage.mockReset().mockResolvedValue({ ok: true });
  saveCurrency.mockReset().mockResolvedValue({ ok: true });
  refresh.mockReset();
});

describe("Language and currency (I2)", () => {
  it("a Language card of two radio rows, the Home currency row and the note", () => {
    render(<LanguageCurrency language="en-GB" currency="GBP" />);
    expect(screen.getByRole("heading", { name: "Language and currency", level: 1 })).toBeInTheDocument();
    const card = screen.getByRole("region", { name: "Language" });
    expect(within(card).getByRole("radio", { name: "English" })).toBeChecked();
    expect(within(card).getByRole("radio", { name: "繁體中文" })).not.toBeChecked();
    expect(screen.getByRole("button", { name: "Home currency £ Pound sterling" })).toBeInTheDocument();
    expect(screen.getByText("Budgets are kept in your home currency. Cash abroad is changed at the rate you got.")).toBeInTheDocument();
  });

  it("picking 繁體中文 saves it and reloads the page in Chinese", async () => {
    render(<LanguageCurrency language="en-GB" currency="GBP" />);
    await act(async () => fireEvent.click(screen.getByRole("radio", { name: "繁體中文" })));
    expect(saveLanguage).toHaveBeenCalledWith("zh-TW");
    expect(refresh).toHaveBeenCalled();
  });

  it("Home currency opens the six currencies (A2a's list) with their signs; picking one saves it", async () => {
    render(<LanguageCurrency language="en-GB" currency="GBP" />);
    fireEvent.click(screen.getByRole("button", { name: /^Home currency/ }));
    const sheet = screen.getByRole("dialog", { name: "Home currency" });
    expect(within(sheet).getByText("Your budget is kept in this. Money abroad is changed into it.")).toBeInTheDocument();
    expect(within(sheet).getAllByRole("radio").map((r) => r.textContent)).toEqual([
      "£Pound sterlingGBP",
      "€EuroEUR",
      "$US dollarUSD",
      "NT$New Taiwan dollarTWD",
      "¥Japanese yenJPY",
      "₦Nigerian nairaNGN",
    ]);
    await act(async () => fireEvent.click(within(sheet).getByRole("radio", { name: /Euro/ })));
    expect(saveCurrency).toHaveBeenCalledWith("EUR");
  });

  it("says so when saving fails, and keeps the choice it had", async () => {
    saveLanguage.mockResolvedValue({ error: "We couldn't save your language. Check your connection and try again." });
    render(<LanguageCurrency language="en-GB" currency="GBP" />);
    await act(async () => fireEvent.click(screen.getByRole("radio", { name: "繁體中文" })));
    expect(screen.getByRole("alert")).toHaveTextContent("We couldn't save your language.");
    expect(screen.getByRole("radio", { name: "English" })).toBeChecked();
  });
});
