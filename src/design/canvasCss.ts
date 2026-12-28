/**
 * The design canvas's shared style file (project/pocket.css on "Voice entries journey"), made from the
 * app's own tokens.css and the text sizes' line heights in globals.css, so the boards and the app use the
 * same colours, sizes and spacing. Boards link it after support.js and write var(--accent), var(--text-row)
 * and the pk-text-* classes instead of typed values. Run `npm run canvas:css` after changing a token, then
 * update the canvas file from docs/design/canvas/pocket.css (canvasCss.test.ts fails until the copy matches).
 */
export function buildCanvasCss(tokensCss: string, globalsCss: string): string {
  const tokens = tokensCss
    // The app loads Geist through next/font; the canvas loads it from Google Fonts by name.
    .replace("var(--font-geist-sans), ", '"Geist", ')
    // A board sets its own theme on its root element, so the dark set applies to any element, not only <html>.
    .replace(/:root\[data-theme="dark"\]/g, '[data-theme="dark"]')
    .replace(/:root\[data-theme="system"\]/g, '[data-theme="system"]')
    .trim();

  // The app steps headings and big amounts up at 768px. A board wider than that (DS boards are 860) that
  // shows the phone app sets data-size="phone" on its root, which puts back the phone sizes.
  const wide = tokensCss.match(/@media \(min-width: 768px\) \{\s*:root \{([^}]*)\}/)?.[1] ?? "";
  const phone = [...wide.matchAll(/(--[a-z0-9-]+):/g)].map(([, name]) => {
    const value = tokensCss.match(new RegExp(`${name}:\\s*([^;]+);`))?.[1];
    return `  ${name}: ${value};`;
  });

  const styles = [...globalsCss.matchAll(/--text-([a-z-]+)--line-height:\s*var\(--(leading-[a-z-]+)\);/g)].map(
    ([, name, leading]) => `.pk-text-${name} { font-size: var(--text-${name}); line-height: var(--${leading}); }`,
  );

  return [
    "/* Pocket design system for the design canvas: generated from src/design/tokens.css by `npm run canvas:css`.",
    " * Do not edit on the canvas: change the app's tokens.css, regenerate, and copy this file to the canvas.",
    " * Use: <link rel=\"stylesheet\" href=\"pocket.css\"> after the support.js line, then var(--…) for colours,",
    " * spacing, radius and shadow, and a pk-text-* class for a text size with its line height.",
    ' * Dark: data-theme="dark" on the board\'s root element. */',
    "",
    tokens,
    "",
    "/* Phone sizes on a wide board: data-size=\"phone\" on its root element. */",
    `[data-size="phone"] {\n${phone.join("\n")}\n}`,
    "",
    "/* Text styles: a size and its line height together, as the app's text-* classes. */",
    ...styles,
    "",
  ].join("\n");
}
