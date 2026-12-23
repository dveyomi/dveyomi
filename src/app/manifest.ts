import type { MetadataRoute } from "next";

/**
 * The web app manifest, so the app saved to a phone's home screen opens like an app.
 *
 * `scope: "/"` makes every page part of the app. Without a manifest, an iPhone takes the
 * page it was saved from (say /budget) as the app's whole area and opens any other page
 * (Expenses, Settings) in a Safari overlay with its own toolbar. Opening at /budget skips
 * the redirect from /. No colours here: every colour lives in tokens.css, and the phone's
 * default splash screen is fine.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Personal Finance OS",
    short_name: "Finance OS",
    id: "/",
    start_url: "/budget",
    scope: "/",
    display: "standalone",
    icons: [{ src: "/favicon.ico", sizes: "any", type: "image/x-icon" }],
  };
}
