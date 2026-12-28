import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ThemeChooser } from "./ThemeChooser";

afterEach(() => {
  document.cookie = "theme=; path=/; max-age=0";
  document.documentElement.removeAttribute("data-theme");
});

describe("ThemeChooser (a picker row opening I8)", () => {
  it("shows the current choice, and opens I8's sheet: System, Light, Dark", () => {
    document.documentElement.dataset.theme = "system";
    render(<ThemeChooser initial="system" />);
    fireEvent.click(screen.getByRole("button", { name: "Appearance System" }));
    const sheet = screen.getByRole("dialog", { name: "Appearance" });
    expect(within(sheet).getAllByRole("radio")).toHaveLength(3);
    expect(within(sheet).getByRole("radio", { name: /^System/ })).toBeChecked();
  });

  it("picking Dark switches <html> to dark and writes the cookie, without a reload", async () => {
    document.documentElement.dataset.theme = "light";
    render(<ThemeChooser initial="light" />);
    fireEvent.click(screen.getByRole("button", { name: "Appearance Light" }));
    fireEvent.click(within(screen.getByRole("dialog", { name: "Appearance" })).getByRole("radio", { name: /^Dark/ }));
    expect(document.documentElement).toHaveAttribute("data-theme", "dark");
    expect(document.cookie).toContain("theme=dark");
    await waitFor(() => expect(screen.getByRole("button", { name: "Appearance Dark" })).toBeInTheDocument());
  });

  it("shows the theme the page actually has when the server's value is stale (back/forward)", () => {
    document.documentElement.dataset.theme = "dark";
    render(<ThemeChooser initial="light" />);
    expect(screen.getByRole("button", { name: "Appearance Dark" })).toBeInTheDocument();
  });

  it("follows a change made elsewhere", async () => {
    document.documentElement.dataset.theme = "light";
    render(<ThemeChooser initial="light" />);
    act(() => {
      document.documentElement.dataset.theme = "system";
    });
    await waitFor(() => expect(screen.getByRole("button", { name: "Appearance System" })).toBeInTheDocument());
  });
});
