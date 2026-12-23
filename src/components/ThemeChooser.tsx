"use client";

import { useI18n } from "@/i18n/client";
import { useSyncExternalStore } from "react";
import { RadioSegments } from "@/components/ui";
import { applyTheme, parseTheme, type Theme } from "@/lib/theme";


/** Re-renders whenever <html data-theme> changes, from this chooser or anywhere else. */
function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}
const pageTheme = () => parseTheme(document.documentElement.dataset.theme);

/** The theme <html data-theme> really has (I1's Appearance value, I8's picked row); `initial` on the server. */
export function usePageTheme(initial: Theme): Theme {
  return useSyncExternalStore(subscribe, pageTheme, () => initial);
}

function subscribeScheme(onChange: () => void) {
  const query = window.matchMedia?.("(prefers-color-scheme: dark)");
  query?.addEventListener("change", onChange);
  return () => query?.removeEventListener("change", onChange);
}

/** Whether the phone is dark right now (I8's "Follows your phone · light right now"). */
export function usePhoneIsDark(): boolean {
  return useSyncExternalStore(subscribeScheme, () => window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false, () => false);
}

/**
 * Light / Dark / Match device. Applies at once and remembers the choice in the
 * `theme` cookie. The selection is read from <html data-theme> (what the page
 * really shows), so it cannot go stale after back/forward; `initial` (the
 * cookie, read on the server) is only used for the server render.
 */
export function ThemeChooser({ initial }: { initial: Theme }) {
  const { m } = useI18n();
  const theme = usePageTheme(initial);
  const options: { value: Theme; label: string }[] = [
    { value: "light", label: m.settingsPage.themes.light },
    { value: "dark", label: m.settingsPage.themes.dark },
    { value: "system", label: m.settingsPage.themes.system },
  ];
  return <RadioSegments label={m.settingsPage.themeTitle} options={options} value={theme} onChange={applyTheme} />;
}
