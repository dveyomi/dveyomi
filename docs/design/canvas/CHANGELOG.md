# pocket.css change log

`pocket.css` is the design canvas's copy of the app's design system. It's made from `src/design/tokens.css`
by `npm run canvas:css`. The app and the canvas must always have the same file, so every change goes in
both places, in the same step:

1. Change `src/design/tokens.css` (or `src/app/globals.css`), run `npm run canvas:css`, and commit the new
   `docs/design/canvas/pocket.css`.
2. Copy it to the canvas: `project/pocket.css` on "Voice entries journey"
   (https://claude.ai/artifact/VgmZWp2TVTz2jsjHknRrct), with `edit_version` or by pasting it.
3. Add an entry at the top of this file: the date, the file's fingerprint, what changed and why, and the
   canvas version it was copied to.

The fingerprint is the first 12 characters of the file's SHA-256 (`sha256sum docs/design/canvas/pocket.css | cut -c1-12`).
`src/design/canvasChangelog.test.ts` fails when the newest entry's fingerprint isn't the file's, so the
file can't change without an entry here. It can't see the canvas, so step 2 relies on whoever made the
change. If you can't reach the canvas, write `Canvas: not yet` and say so to David. The next session
copies it over and adds the version.

Entries are newest first. The canvas versions are what `get_artifact` gives after the edit.

## 2026-12-27 · `d95d30086f9b` · #67, #69 and #71 merged together

- **What:** the live file after all three were merged: the motion settings from #67 and #69 and the
  3 px swatch corner from #71, each as in its own entry below.
- **Canvas:** updated, version `1798376470-b4fd`. The motion settings only reached the canvas here; #71's
  corner was already there (`1798370583-83b2`).
- **Known problem:** #69's `--bar-from: 0%` (where a moving bar starts) has the same name as the bar's
  starting colour, `--bar-from: #4A5BD9`. In the app, a gradient bar that slides to a new amount draws
  blank. On the canvas the colour comes later in the file and wins, so boards look right. Not fixed yet.

## 2026-12-27 · `e8154035b07e` · Swatch corner (#71)

- **What:** added `--radius-swatch: 3px`, the corner of the 10 px square beside each amount on How you
  paid. The boards use 3 px; David compared it with 8 px (a circle) and kept 3 px.
- **Canvas:** updated, version `1798370583-83b2`.

## 2026-12-27 · `86b91ea13234` · What changed after you add an expense (#69)

- **What:** added `--motion-bar-move` 400 ms, `--ease-bar-move`, `--bar-from: 0%`, `--motion-row-added`
  1600 ms and `--motion-amount-fade` 180 ms (R147 to R149, the Motion board).
- **Canvas:** not copied at the time. Copied on 27 Dec with the merged file (`1798376470-b4fd`).

## 2026-12-27 · `8e5b4b2d3602` · Sheets, switches, pressing and ⋯ menus (#67)

- **What:** added `--motion-sheet-in` 320 ms and `--motion-sheet-out` 200 ms, `--motion-pill-slide`
  220 ms with `--pill-from-left` and `--pill-from-right`, `--motion-press-in` 80 ms,
  `--motion-press-out` 150 ms and `--scale-press` 0.97, `--motion-menu-in` 160 ms,
  `--motion-menu-out` 110 ms and `--scale-menu` 0.92 (R143 to R146, the Motion board).
- **Canvas:** not copied at the time. Copied on 27 Dec with the merged file (`1798376470-b4fd`).

## 2026-12-27 · `6893d908c76f` · Split bar colours and category shades 1–3 (#68)

- **What:** added `--split-1` and `--split-2` for a bar split into two parts of one whole (How you paid):
  #4A5BD9 and #9AA4EE in light, #5361E3 and #8A95EC in dark, checked for colour blindness. Category
  colours 1–3 took DS1's shades: `--chart-1` #2F74B5 → #2F7FC0, `--chart-2` #7556D1 → #7A68E0,
  `--chart-3` #2A7F86 → #2F8A9B.
- **Canvas:** updated, version `1798361585-1c3d`.

## 2026-12-26 · `4a3f4db05bea` · Phone sizes on a wide board

- **What:** added `[data-size="phone"]`, which undoes the 768 px step (title 20, heading 17, total 36,
  display 40, hero 44, hero pence 26), so an 860 px design-system board shows phone sizes.
- **Canvas:** updated; the version wasn't recorded.

## 2026-12-26 · `c6c75b1ba695` · First version

- **What:** `pocket.css` made from the app's tokens: every colour (light, dark and match device), text
  size and line height, spacing, corners, sizes, motion and shadow, and a `pk-text-*` class for each
  text size.
- **Canvas:** created as `project/pocket.css`; the version wasn't recorded.
