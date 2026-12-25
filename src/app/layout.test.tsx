import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import manifest from "./manifest";

vi.mock("next/font/google", () => ({ Geist: () => ({ variable: "font" }) }));
vi.mock("@/i18n/I18nRoot", () => ({ I18nRoot: ({ children }: { children: ReactNode }) => children }));
vi.mock("@/i18n/server", () => ({ getServerI18n: vi.fn() }));
import RootLayout from "./layout";

describe("the page's <head>", () => {
  // Safari reads the manifest from <head> only; tags from generateMetadata are streamed into <body>.
  it("has the home-screen app's tags, so an iPhone keeps every page inside the app", () => {
    const html = renderToStaticMarkup(<RootLayout params={Promise.resolve({})}>page</RootLayout>);
    const head = html.slice(0, html.indexOf("</head>"));
    expect(head).toContain('<link rel="manifest" href="/manifest.webmanifest"/>');
    expect(head).toContain('<meta name="mobile-web-app-capable" content="yes"/>');
    expect(head).toContain('<meta name="apple-mobile-web-app-capable" content="yes"/>');
    expect(head).toContain(`<meta name="apple-mobile-web-app-title" content="${manifest().short_name}"/>`);
  });
});
