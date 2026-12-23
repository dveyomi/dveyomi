"use client";

import { useState, useSyncExternalStore } from "react";
import { ListPickerSheet, PickerRow } from "@/components/ds";
import { useI18n } from "@/i18n/client";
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
 * I8: Appearance, on the list picker. A row applies at once (the page and the `theme` cookie); Done
 * closes. `initial` (the cookie, read on the server) is only used for the server render.
 */
export function AppearanceSheet({ open, onClose, initial }: { open: boolean; onClose: () => void; initial: Theme }) {
  const { m } = useI18n();
  const p = m.prefs;
  const theme = usePageTheme(initial);
  const dark = usePhoneIsDark();
  return (
    <ListPickerSheet<Theme>
      title={p.appearance}
      subtitle={p.appearanceSub}
      open={open}
      onClose={onClose}
      value={theme}
      onChange={applyTheme}
      options={[
        { value: "system", name: p.themes.system, detail: p.themeDetail.system(dark), icon: "phone", tint: "brand" },
        { value: "light", name: p.themes.light, detail: p.themeDetail.light, icon: "sun", tint: 5 },
        { value: "dark", name: p.themes.dark, detail: p.themeDetail.dark, icon: "moon", tint: 2 },
      ]}
    />
  );
}

/**
 * Appearance as a picker row that opens I8's sheet (the design gallery's switch). The value is read
 * from <html data-theme> (what the page really shows), so it cannot go stale after back/forward.
 */
export function ThemeChooser({ initial }: { initial: Theme }) {
  const { m } = useI18n();
  const theme = usePageTheme(initial);
  const [open, setOpen] = useState(false);
  return (
    <>
      <PickerRow look="grouped" label={m.prefs.appearance} value={m.prefs.themes[theme]} onOpen={() => setOpen(true)} />
      <AppearanceSheet open={open} onClose={() => setOpen(false)} initial={initial} />
    </>
  );
}
