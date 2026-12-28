# The board converter can apply the 28 Dec decisions

- **Date:** 2026-12-28
- **Touched:** Code · Docs
- **Pull request:** [#81](https://github.com/dveyomi/dveyomi/pull/81)
- **What:** `npm run canvas:convert -- <in> <out> --tidy` now runs over boards already converted to pocket.css and applies the 28 Dec decisions: spacing onto the scale, the app's text sizes, pill corners on thin bars and 4 px chart bar tops, the app's shadows, and old-palette colours moved to their tokens. Without `--tidy` it also now reads shadows written colour-first or with `0px`, four-value corners and 28 px text. The boards themselves are tidied by the canvas owner session (`docs/design/canvas/message-tidy-boards.md`).
- **Why:** So the boards match the app after the spacing change (#80), without hand-editing 300 boards.
- **Details:** [docs/design/canvas/convert-boards.md](../design/canvas/convert-boards.md)
