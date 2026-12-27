# The canvas boards use pocket.css

- **Date:** 2026-12-27
- **Touched:** Canvas
- **Pull request:** [#77](https://github.com/dveyomi/dveyomi/pull/77)
- **What:** 285 flow boards on the "Voice entries journey" canvas now take their colours, text sizes, spacing, corners and shadows from `project/pocket.css` instead of typed values (41,518 values swapped). Skipped: 22 explorations (`Flow-X-…`), and DS1, which already used the file. Failed: 0. Canvas version after the upload: `1798394233-acde`.
- **Why:** So a change to the design system reaches every board, instead of being typed again on each one.
- **Details:** [docs/design/canvas/convert-boards.md](../design/canvas/convert-boards.md), and below.

## What looks different

All 285 boards were compared before and after, element by element and as pictures.

- 15 px text is now 16 px, on 268 boards, as the guide expects. Whether the larger text wraps or is cut off
  anywhere wasn't checked.
- On 19 dark boards the strip behind the yellow design note, below the screen, is white instead of dark:
  `pocket.css` sets the page to light and the converter marks only the screen as dark. David's call: the note
  is an annotation, not part of the design, so it stays. The boards: DK-B1d, B7e, B7f, B7g, C2n, C10s, D1m,
  D1r, D1w, D8s, I3d, I9, and Copy-DK-B7e, B7f, B7g, C2n, C10s, D1w, I9.

## The 20 most common typed values kept

These aren't in the design system, so the converter left them. David decides whether each one joins it or
moves to the nearest value.

| # | Value | Times | Boards |
|---|---|---|---|
| 1 | gap 2px | 1,353 | 109 |
| 2 | padding 10px | 1,216 | 189 |
| 3 | radius 2px | 1,180 | 61 |
| 4 | gap 6px | 861 | 180 |
| 5 | padding 5px | 812 | 27 |
| 6 | padding 14px | 784 | 231 |
| 7 | gap 10px | 548 | 194 |
| 8 | margin 2px | 349 | 79 |
| 9 | radius 3px 3px 1px 1px | 301 | 7 |
| 10 | padding 3px | 258 | 167 |
| 11 | gap 3px | 258 | 86 |
| 12 | margin 6px | 214 | 58 |
| 13 | radius 6px | 162 | 37 |
| 14 | radius 5px | 141 | 9 |
| 15 | colour #FFF6D6 (background) | 126 | 113 |
| 16 | colour #C99700 (border) | 123 | 109 |
| 17 | colour #353642 (background) | 121 | 14 |
| 18 | colour #4D3D00 (text) | 118 | 104 |
| 19 | colour #A8AAB8 (text) | 116 | 1 |
| 20 | padding 40px | 111 | 110 |

15, 16 and 18 are the yellow design notes' own colours, which aren't part of the app.
