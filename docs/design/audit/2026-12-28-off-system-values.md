# Sizes and colours outside the design system (audit, 28 Dec)

Step 1 of making the boards and the app agree: list every value that isn't in the design system, on both
sides. Nothing is changed by this audit. Decisions come after it, in step 2.

## The app (done)

Scanned 413 app files under `src/` (tests left out). Full list:
[2026-12-28-app-off-system.json](2026-12-28-app-off-system.json).

**Colours, corners, shadows and text sizes are already closed.** `globals.css` turns off Tailwind's own sets
(`--color-*`, `--radius-*`, `--shadow-*`, `--text-*: initial`), so the app can only use the named ones. The scan
found no hex colour, typed corner, shadow or text size in app code.

**Spacing is the gap: 248 uses of a size between the 4-px steps.** The system's scale is `--space-1` to
`--space-8` (4 to 32 px), but Tailwind still accepts half steps, so the app uses them:

| Size | Uses | Files | Typical use |
|---|---|---|---|
| 6 px | 80 | 49 | gap between an icon and its label |
| 10 px | 60 | 37 | inside small chips and badges |
| 2 px | 34 | 27 | between a title and its caption |
| 14 px | 33 | 26 | inside fields and rows |
| 3 px | 4 | 2 | inside the segmented switch |
| 5 px | 2 | 1 | calendar day cell |
| 18 px, 22 px | 1, 6 | 1, 1 | the + menu |

Larger one-offs (36 to 240 px) are layout offsets, such as room for the bottom bar or a sheet's top, each used
once or twice: 40 px (15 uses), 48, 52, 60, 64, 96, 112, 140, 240.

## The boards (waiting)

The converter's full list of values it kept, from the canvas owner's session: not here yet. The top 20 are in
[docs/changes/2026-12-27-boards-use-pocket-css.md](../../changes/2026-12-27-boards-use-pocket-css.md); the
same half steps lead (2, 6, 10 and 14 px), plus corners of 2, 5 and 6 px.

## Step 2: what David decides

For each value: it joins the system, it rounds to the nearest size, or it's a one-off fixed where it is. The
proposal, to decide on once the board list is in:

- **Join:** 2, 6, 10 and 14 px as half steps, because both sides use them hundreds of times and rounding 14 px
  would move every field and row.
- **Round:** 3, 5, 18 and 22 px, and the board corners of 2, 5 and 6 px, to the nearest named size.
- **Name:** the layout offsets that repeat (40 px), for what they're for, not their size.
