"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { HeaderButton, ListPickerSheet } from "@/components/ds";
import { LOCALE_COOKIE, prefCookie } from "@/i18n/cookies";
import { useI18n } from "@/i18n/client";
import { LANGUAGE_MARK, LANGUAGE_SELF, LOCALES, type Locale } from "@/lib/locale";

/**
 * A1's "English ⌄" (R114): opens A1a, the language list. Signed out there's no profile, so the pick is
 * kept in the locale cookie (the profile takes it after sign-in) and the page redraws in it.
 */
export function LanguageButton() {
  const { m, locale } = useI18n();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<Locale>(locale);
  return (
    <>
      <HeaderButton icon="globe" onClick={() => setOpen(true)} label={m.setup.languageButton(LANGUAGE_SELF[picked])} menu>
        {LANGUAGE_SELF[picked]}
      </HeaderButton>
      <ListPickerSheet<Locale>
        title={m.prefs.language}
        subtitle={m.prefs.languageSub}
        open={open}
        onClose={() => setOpen(false)}
        value={picked}
        onChange={(l) => {
          setPicked(l);
          document.cookie = prefCookie(LOCALE_COOKIE, l);
          document.documentElement.lang = l;
          router.refresh();
        }}
        options={LOCALES.map((l) => ({ value: l, name: LANGUAGE_SELF[l], detail: m.prefs.languageDetail[l], mark: LANGUAGE_MARK[l] }))}
      />
    </>
  );
}
