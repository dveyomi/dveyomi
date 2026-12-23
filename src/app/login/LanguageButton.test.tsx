import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@/i18n/client";
import { LanguageButton } from "./LanguageButton";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

describe("LanguageButton (A1, A1a, R114)", () => {
  beforeEach(() => {
    refresh.mockReset();
    document.cookie = "locale=; max-age=0; path=/";
  });

  it("shows the language in its own words and opens A1a's list: EN English, 中 繁體中文, with Done", () => {
    render(<LanguageButton />);
    fireEvent.click(screen.getByRole("button", { name: "Language: English" }));
    const sheet = screen.getByRole("dialog", { name: "Language" });
    expect(within(sheet).getByText("The app’s words, dates and numbers.")).toBeInTheDocument();
    expect(within(sheet).getByRole("radio", { name: /English.*English \(UK\)/ })).toHaveAttribute("aria-checked", "true");
    expect(within(sheet).getByRole("radio", { name: /繁體中文.*Traditional Chinese \(Taiwan\)/ })).toHaveAttribute("aria-checked", "false");
    expect(within(sheet).getByText("EN")).toBeInTheDocument();
    expect(within(sheet).getByText("中")).toBeInTheDocument();
    expect(within(sheet).getByRole("button", { name: "Done" })).toBeInTheDocument();
  });

  it("picking 繁體中文 remembers it in the locale cookie and redraws sign-in in it", () => {
    render(<LanguageButton />);
    fireEvent.click(screen.getByRole("button", { name: "Language: English" }));
    fireEvent.click(screen.getByRole("radio", { name: /繁體中文/ }));
    expect(document.cookie).toContain("locale=zh-TW");
    expect(refresh).toHaveBeenCalled();
  });

  it("in 繁體中文 the button reads 繁體中文", () => {
    render(
      <I18nProvider locale="zh-TW" currency="TWD">
        <LanguageButton />
      </I18nProvider>,
    );
    expect(screen.getByRole("button", { name: "語言：繁體中文" })).toHaveTextContent("繁體中文");
  });
});
