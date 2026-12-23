import { expect, test, type Page } from "@playwright/test";
import { localStack, STACK_MISSING } from "./session";

// Appearance (R56, I8, DS7): System is the default and follows the phone from the first paint; Light and Dark
// hold whatever the phone says. Signed out, on sign-in (A1): the tokens are the same on every screen.

const stack = localStack();

const DARK_BG = "rgb(16, 17, 22)"; // --bg dark, #101116
const LIGHT_BG = "rgb(244, 244, 248)"; // --bg light, #F4F4F8

async function look(page: Page) {
  return page.evaluate(() => ({ theme: document.documentElement.dataset.theme, bg: getComputedStyle(document.body).backgroundColor }));
}

test.beforeAll(() => {
  test.skip(stack === null, STACK_MISSING);
});

for (const [scheme, cookie, theme, bg] of [
  ["dark", null, "system", DARK_BG],
  ["light", null, "system", LIGHT_BG],
  ["dark", "system", "system", DARK_BG],
  ["dark", "light", "light", LIGHT_BG],
  ["light", "dark", "dark", DARK_BG],
] as const) {
  test(`a ${scheme} phone with ${cookie ? `theme=${cookie}` : "no theme chosen"} shows ${bg === DARK_BG ? "dark" : "light"}`, async ({ browser, baseURL }) => {
    const context = await browser.newContext({ colorScheme: scheme, viewport: { width: 390, height: 844 } });
    if (cookie) await context.addCookies([{ name: "theme", value: cookie, url: baseURL! }]);
    const page = await context.newPage();
    await page.goto("/login");
    expect(await look(page)).toEqual({ theme, bg });
    await context.close();
  });
}

test("on a dark phone, System is the same screen as Dark", async ({ browser, baseURL }) => {
  const shot = async (cookie: string) => {
    const context = await browser.newContext({ colorScheme: "dark", viewport: { width: 390, height: 844 } });
    await context.addCookies([{ name: "theme", value: cookie, url: baseURL! }]);
    const page = await context.newPage();
    await page.goto("/login");
    await page.getByRole("button", { name: /Continue with Google/ }).waitFor();
    const png = await page.screenshot({ animations: "disabled" });
    await context.close();
    return png;
  };
  expect((await shot("system")).equals(await shot("dark"))).toBe(true);
});
