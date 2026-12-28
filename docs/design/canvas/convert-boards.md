# Converting the canvas boards to pocket.css

For a session run by the owner of the "Voice entries journey" canvas
(https://claude.ai/artifact/VgmZWp2TVTz2jsjHknRrct), who can download every board at once.
The goal: every flow board uses the shared design system file, `project/pocket.css`, instead of typed
colours and sizes, so a change to the design system reaches every board.

`pocket.css` is made from the app's own tokens (`src/design/tokens.css`) by `npm run canvas:css`. Never edit
it on the canvas: change the app's tokens, regenerate, copy the file up. `src/design/canvasCss.test.ts`
fails while the repo copy is out of date. Every change is logged in `docs/changes/` (Touched: pocket.css), with
the canvas version it was copied to; check the newest one before you start (`npm run changes`), so you know
the canvas copy is current.

## What the converter does

`npm run canvas:convert -- <boards folder> <out folder>` (`src/design/canvasConvert.ts`):

- Changes only `style="…"` attributes. Words, links, scripts, the board's own `<style>` block and any value
  with a `{{template}}` stay as they are.
- Swaps a typed value only when it matches a design system value exactly: colours (picked by what they
  paint: text, fill or line), font sizes, radii, 4 px spacing steps and shadows.
- Keeps everything else as typed and lists it in `report.json`, by board, with a count. It never guesses.
- Dark boards (`Flow-DK-…`) are matched against the dark colours and get `data-theme="dark"`.
- Every board gets `data-size="phone"`, so a wide board shows phone text sizes.
- Links `pocket.css` after the board's `support.js` line (or after `<title>` on a saved page).

- Reads colours written as `#fff` or `rgb(…)` and shadows written as `.06`.

The 22 "NOT EDITABLE YET" copies (`Flow-Copy-…`, dark ones `Flow-Copy-DK-…`) are converted too: they are
saved pages with ordinary inline styles, not pictures. Their yellow design notes keep their own colours,
which aren't part of the app, and show up in the report.

Left alone: explorations (`Flow-X-…`), desktop boards (`Flow-Desktop-…`), and boards that already link
`pocket.css` (DS1 does).

## Steps

1. Download every `project/Flow-*.dc.html` board and `project/pocket.css` into one empty folder.
2. Check the canvas `pocket.css` matches `docs/design/canvas/pocket.css` in this repo. If not, stop and ask.
3. Run `npm run canvas:convert -- <that folder> <an empty out folder>`.
4. Before uploading, check a sample looks unchanged: render 10 boards before and after, light and dark,
   one from each flow row, side by side at 390 wide. Expected differences only: 15 px text now 16 px (on
   boards not yet updated), and the three category shades that changed on 26–27 Dec (Blue #2F7FC0,
   Purple #7A68E0, Teal #2F8A9B). Anything else: stop and report the board.
5. Upload the converted boards over the old ones. Change nothing else on the canvas.
6. Report back: how many boards converted, skipped and failed, and the 20 most common kept values from
   `report.json` (typed values that aren't in the design system). Those are the drift list David decides on:
   each either becomes a design system value or is changed on the board to the nearest one.

## Not part of this job

Changing any design, the app, or DS1's swatch list. Deciding what a kept value should become.

## The tidy pass (28 Dec decisions)

`npm run canvas:convert -- <boards folder> <out folder> --tidy` runs over every flow board, those already
linking `pocket.css` included, and also applies David's 28 Dec decisions
(`docs/design/audit/2026-12-28-off-system-values.md`, rules in `src/design/canvasTidy.ts`):

- **Spacing** onto the scale: 6→8, 10→12, 14→16, 3→2, 5→4, 18→16, 22→24.
- **Text** follows the app: 18 → `--text-title` (20), 30 → `--text-ring` (28).
- **Corners:** a thin bar's 2 px → `--radius-pill`; a chart bar's top (3/1, 4/2, 6/3) → `--radius-bar` (4).
- **Shadows:** the + button's blue glow, the nav and every menu → `--shadow-float`; small lifts → `--shadow-pill`;
  dark cards → `--shadow-card`.
- **Colours** from earlier palettes, a shade off a token, → that token; the old lime note on C2, C3, C7, C8, C9 →
  the brand tint's ink and edge; the dark boards' #353642 → `--card-raised`.

It always reads, without `--tidy` too: shadows with the colour first or `0px`, corners written as four
values (`24px 24px 0 0`), 28 px text and the 3 and 6 px corners.

Left as typed (and in the report): the yellow notes, the phone keyboard, and anything not listed. The design
system boards (`DS…`) and the handover board (`HO`) are never tidied. A second run changes nothing.

Expected differences when you compare before and after: spacing off by 1–4 px in places, sheet titles 2 px
larger, the + button without its blue glow, chart bar tops squarer, a few tints a shade different, and the
lime note now brand blue. Anything else: stop and report the board.
