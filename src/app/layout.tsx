import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import { Suspense } from "react";
import { localeScript } from "@/i18n/cookies";
import { I18nRoot } from "@/i18n/I18nRoot";
import { getServerI18n } from "@/i18n/server";
import { DEFAULT_THEME, themeScript } from "@/lib/theme";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  // appleWebApp: opened from an iPhone's home screen it runs as an app, named as in the manifest. The status
  // bar keeps iOS's default style, which the screens already leave room for.
  return {
    title: "Personal Finance OS",
    description: m.shell.tagline,
    appleWebApp: { capable: true, title: "Finance OS" },
  };
}

/**
 * Draw under the phone's home indicator; the tab bar pads itself with the safe-area inset.
 * The app supports both schemes; tokens.css sets color-scheme for the chosen theme.
 */
export const viewport: Viewport = { viewportFit: "cover", colorScheme: "light dark" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The server says System (R56: follows the phone, even without JavaScript); the inline script swaps in a saved
    // Light or Dark before first paint and hydration, so React is told not to mind it.
    <html lang="en-GB" data-theme={DEFAULT_THEME} className={`${geistSans.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        {/* Applies the theme cookie before first paint (keeps pages static; see src/lib/theme.ts). */}
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        {/* Sets <html lang> from the locale cookie before first paint. */}
        <script dangerouslySetInnerHTML={{ __html: localeScript }} />
      </head>
      <body className="flex min-h-full flex-col bg-bg font-sans text-text">
        {/* The language and currency come from cookies, so everything below is rendered at request time. */}
        <Suspense fallback={null}>
          <I18nRoot>{children}</I18nRoot>
        </Suspense>
      </body>
    </html>
  );
}
