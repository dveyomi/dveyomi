import { renderToString } from "react-dom/server";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@/i18n/client";

const { saveHomeTimezone, refresh } = vi.hoisted(() => ({ saveHomeTimezone: vi.fn(), refresh: vi.fn() }));
vi.mock("./settingsActions", () => ({ saveHomeTimezone }));
vi.mock("./actions", () => ({ signOut: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh, push: vi.fn() }), usePathname: () => "/settings" }));

import { SettingsHome } from "./SettingsHome";
import { monthlyOn } from "@/lib/calc";

const props = {
  pay: { ...monthlyOn(24), nonworking: "before" as const },
  timezone: "Europe/London",
  zones: ["Europe/London", "Asia/Taipei", "America/New_York"],
  language: "en-GB" as const,
  currency: "GBP" as const,
  recurringCount: 7,
  tripCount: 5,
  theme: "system" as const,
};

beforeEach(() => {
  saveHomeTimezone.mockReset().mockResolvedValue({ ok: true });
  document.documentElement.dataset.theme = "system";
});
afterEach(() => {
  document.cookie = "theme=; path=/; max-age=0";
  document.documentElement.removeAttribute("data-theme");
});

describe("Settings (I1)", () => {
  it("the server's render shows the theme saved in the cookie, not Light", () => {
    const html = renderToString(<SettingsHome {...props} theme="dark" />);
    expect(html).toMatch(/Light or dark<\/[a-z]+>(<[^>]+>)*Dark/);
  });

  it("three cards of rows, each with its detail and value, and Sign out in red", () => {
    render(<SettingsHome {...props} />);
    expect(screen.getByRole("heading", { name: "Settings", level: 1 })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /^Budget dates/ })).toHaveAttribute("href", "/settings/dates");
    expect(screen.getByRole("link", { name: /^Budget dates/ })).toHaveTextContent("Payday, moved for weekends and bank holidays24th");
    expect(screen.getByRole("button", { name: /^Home time zone/ })).toHaveTextContent("UK time");
    expect(screen.getByRole("link", { name: /^Language and currency/ })).toHaveTextContent("English · £ Pound");
    expect(screen.getByRole("button", { name: /^Appearance/ })).toHaveTextContent("Light or darkSystem");
    expect(screen.getByRole("link", { name: /^Recurring payments/ })).toHaveTextContent("7");
    expect(screen.getByRole("link", { name: /^Trips/ })).toHaveAttribute("href", "/expenses/trips");
    expect(screen.getByRole("link", { name: /^Account/ })).toHaveAttribute("href", "/settings/account");
    expect(screen.getByRole("link", { name: /^Privacy/ })).toHaveAttribute("href", "/settings/privacy");
    expect(screen.getByRole("link", { name: /^Help and feedback/ })).toHaveAttribute("href", "/settings/help");
    expect(screen.getByRole("button", { name: "Sign out" })).toHaveClass("text-danger-fg");
  });

  it("Appearance (I8): System opens a sheet of System, Light and Dark; Dark switches the page and the cookie", async () => {
    render(<SettingsHome {...props} />);
    fireEvent.click(screen.getByRole("button", { name: /^Appearance/ }));
    const sheet = screen.getByRole("dialog", { name: "Appearance" });
    expect(within(sheet).getByText("Pocket can follow your phone, or stay light or dark.")).toBeInTheDocument();
    expect(within(sheet).getByRole("radio", { name: /^System/ })).toHaveAttribute("aria-checked", "true");
    expect(within(sheet).getByText("Follows your phone · light right now")).toBeInTheDocument();
    expect(within(sheet).getByText("Always light")).toBeInTheDocument();
    expect(within(sheet).getByText("Always dark")).toBeInTheDocument();
    fireEvent.click(within(sheet).getByRole("radio", { name: /^Dark/ }));
    expect(document.documentElement).toHaveAttribute("data-theme", "dark");
    expect(document.cookie).toContain("theme=dark");
    await waitFor(() => expect(within(sheet).getByRole("radio", { name: /^Dark/ })).toHaveAttribute("aria-checked", "true"));
    fireEvent.click(within(sheet).getByRole("button", { name: "Done" }));
    await waitFor(() => expect(screen.getByRole("button", { name: /^Appearance/ })).toHaveTextContent("Dark"));
  });

  it("Home time zone (I9): the current zone first, then search by city; Done saves the zone picked", async () => {
    render(<SettingsHome {...props} />);
    fireEvent.click(screen.getByRole("button", { name: /^Home time zone/ }));
    const sheet = screen.getByRole("dialog", { name: "Home time zone" });
    expect(within(sheet).getByText("Your budget days start and end in this time zone, even when you travel.")).toBeInTheDocument();
    expect(within(sheet).getByRole("radio", { name: /^UK time/ })).toHaveAttribute("aria-checked", "true");
    fireEvent.click(within(sheet).getByRole("radio", { name: /^Another time zone/ }));
    fireEvent.change(within(sheet).getByRole("searchbox", { name: "Search by city" }), { target: { value: "taipei" } });
    fireEvent.click(within(sheet).getByRole("radio", { name: /^Taiwan time/ }));
    await act(async () => fireEvent.click(within(sheet).getByRole("button", { name: "Done" })));
    expect(saveHomeTimezone).toHaveBeenCalledWith("Asia/Taipei");
    expect(refresh).toHaveBeenCalled();
  });

  it("in Chinese: 設定, 英國時間, 跟隨系統", () => {
    render(
      <I18nProvider locale="zh-TW" currency="GBP">
        <SettingsHome {...props} language="zh-TW" />
      </I18nProvider>,
    );
    expect(screen.getByRole("heading", { name: "設定" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^所在時區/ })).toHaveTextContent("英國時間");
    expect(screen.getByRole("button", { name: /^外觀/ })).toHaveTextContent("跟隨系統");
    expect(screen.getByRole("link", { name: /^語言和幣別/ })).toHaveTextContent("繁體中文 · £ 英鎊");
  });
});
