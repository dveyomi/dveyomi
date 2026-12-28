import type { Page } from "@playwright/test";
import type { SeededUser } from "./session";

/** Opens a list, lets what it loads ahead arrive, then makes every screen opened after it slow. */
export async function slowAfter(page: Page, user: SeededUser, baseURL: string, path: string, slowMs = 2500) {
  await page.context().addCookies(user.cookies.map((c) => ({ ...c, url: baseURL })));
  await page.goto(path);
  await page.waitForLoadState("networkidle");
  await page.route("**/*", async (route) => {
    const h = route.request().headers();
    if (h.rsc && !h["next-router-prefetch"]) await new Promise((r) => setTimeout(r, slowMs));
    await route.continue();
  });
}
