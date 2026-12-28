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

## The boards (done)

198 values the converter left typed, used 11,353 times on the 285 converted boards. Full list:
[2026-12-28-board-off-system.json](2026-12-28-board-off-system.json) (recounted by the owner's session with the
repo's converter; it matches the conversion record). They fall into three groups.

### 1. Already in the system, written another way (no decision: fix the converter)

The converter only recognises a value written exactly as `pocket.css` writes it, so these were missed.

| Board value | Is | Uses |
|---|---|---|
| `rgba(30, 31, 43, 0.06) 0px 1px 2px, …0.05 0px 4px 16px` | `--shadow-card` | 59 |
| `rgba(30, 31, 43, 0.14) 0px 1px 3px` | `--shadow-pill` | 25 |
| corners `24px 24px 0 0` (and `0px`) | `--radius-sheet`, top only | 53 |
| corners `0 0 20px 20px` (and `0px`) | `--radius-lg`, bottom only | 26 |
| corner 6px | `--radius-check` / `--radius-skeleton` (two tokens, one size) | 162 |
| text 28px | `--text-ring` / `--text-app-name` (two tokens, one size) | 34 |

### 2. Not the app (leave)

- The yellow design notes: #FFF6D6, #C99700, #4D3D00 (367 uses).
- The phone's own keyboard and system parts drawn on the boards: #000000, #D1D3D9, #ABB0BA, #0A60FF,
  `0 1px 0 rgba(0,0,0,0.3)`, 9 px text, 5 px corners (about 380 uses).
- DS7 and the other DS boards, which show token values as swatches.

### 3. Real gaps: David decides

**a. In-between spacing (both sides).** Boards: 2 px (1,736 uses), 10 px (1,801), 6 px (1,170), 14 px (830),
3 px (516), 5 px (812, mostly calendar cells). App: 6 px 80, 10 px 60, 2 px 34, 14 px 33.
*Proposal:* add 2, 6, 10 and 14 px to the scale. Name 3 px (the switch's inside) and 5 px (calendar cells) for
the part that uses them, not as general sizes.

**b. Small corners.** 2 px (1,180 uses, 61 boards) and the chart bars' rounded tops (`3px 3px 1px 1px`,
`4px 4px 2px 2px`, `6px 6px 3px 3px`, 393 uses). *Proposal:* add one tiny corner (2 px) and one chart-bar corner.

**c. Colours from earlier palettes, a shade off a token.** For example #E3F3EC and #E3F2EC (32) for
`--positive-tint` #E3F3EE; #9AA5F0 (58) for `--split-2` #9AA4EE; #9A6B00 (30) for `--warning-fg` #8F5B00;
#E1EEF6 (21) for `--cat-tint-1`; #2A6F97 (18) for `--sky-ink`; #D9D9D5 (21, the old warm sheet handle) for
`--border-line`; Analytics' category tints on B7e–B9 (#DCEFF6, #E2E9FA, #E8F3DC, #EDE4FA, #F9E1EC, #DDF1F1)
for the `--cat-tint-*` set; the old chart colours on the H4 boards and RP2 (#3E8FD6, #C9577A, #B7791F,
#5D6B82) for `--chart-*`. *Proposal:* move every one to its token. No colour joins the system.

**d. The old lime brand, still on C2, C3, C7, C8 and C9:** the info box's border #DCEFA0 and text #2E3B00.
*Proposal:* the accent tint and its ink, as everywhere else.

**e. Dark boards.** #353642 (about 140 uses) is a dark surface that isn't a token, and their shadows are typed
per board. (#8B7BEA on the dark boards is right: it's where the dark bar gradient ends, `--bar-to`, decided
26 Dec.) *Proposal:* #353642 to `--card-raised` (#2A2B35), or added as a dark-only token if it must stay
lighter; the shadows to their dark tokens.

**f. Shadows the app doesn't have.** The + button's blue glow `0 6px 18px rgba(74,91,217,0.35)` (88 uses) and
the nav's `0 4px 20px rgba(30,31,43,0.12)` (50) differ from the app, which uses `--shadow-float`
(`0 8px 24px`, no glow) for both. Menus use three shadows (`0 6px 20px …0.18`, `0 8px 30px …0.18`,
`0 12px 32px …0.22`) where the app has none for menus. *Proposal:* the app's `--shadow-float` wins for the nav
and +; one new `--shadow-menu` for every pop-over menu.

**g. Text sizes.** 18 px (47 uses, I9 and 30 other boards) and 30 px (D4–D7). *Proposal:* look at each in place
and move it to `--text-heading` (17 px) or `--text-title` (20 px) unless it's drawn that size on purpose.

## Step 3, once David has decided

Tokens in `tokens.css` and `pocket.css`; the app's classes moved to them; the converter taught group 1 and
rerun on the boards; `pocket.css` copied to the canvas. Then a test that fails on spacing off the scale in
the app, and the converter's report checked for new kept values.

## Decisions (David, 28 Dec)

- **c, d, e, f: accepted** as proposed above, with one change to f: no new `--shadow-menu`. The app's menus
  (PopoverMenu, the + menu) already share `shadow-float`, so the boards' three menu shadows map to it.
- **Found while building:** card buttons were 22 inside → **24**, as bottom buttons; the + menu's actions were
  14 · 10 · 18 and 10 apart → **16 · 8 · 16, 12 apart**. Tips are 12 inside on every side.
- **a. Spacing: the scale is 2, 4, 8, 12, 16, 20, 24, 28, 32.** 6, 10 and 14 are dropped, not added.
  Checked against Material, Atlassian, Polaris, Carbon and Primer (their published token packages): none
  has 10 or 14; 2 is in all of them; 6 is in three, but none uses it for our cases.
  Where each old value goes:
  - 14 → **16** inside fields, form rows, picker rows, search, the note box, cards, banners and the toast's
    distance from the screen edge; → **12** inside pills and chips (matches the boards) and small gaps.
  - 6 → **8** between an icon and its label, a label and its field, a title and its details;
    → **4** for the small nudges that pull a line up.
  - 10 → **8** between two buttons side by side; → **12** between blocks inside a card, an icon circle
    and its text, and the top and bottom of tips.
  - Board-only: 3 → **2** inside the segmented switch; 5 → **4** inside calendar day cells.
  - Kept tighter than Material on purpose (Primer agrees): pills 12 (Material 8/16), icon circle to
    text 12 (Material 16).
- **Two card sizes**, now official:
  - **Normal** (full-width cards: Left to spend, balance, question, ask, banners): 16 inside, 12 between parts.
  - **Compact** (cards side by side, e.g. Cash and How you paid; choice boxes): 12 inside, 8 between parts.
  - Rule: side-by-side cards are always Compact; full-width cards are always Normal.
- **b. Corners:**
  - **No 2 px corner token for bars.** Every 2 px corner on the boards is on a thin bar 3–4 px tall
    (calendar day bars, row progress bars and their fills), where 2 px just makes the ends round. These map
    to `--radius-pill`, as the app already draws them: every bar is fully rounded, whatever its height.
  - **Chart bars** (the trip each-day / weekly / monthly chart) have solid fills, never the gradient
    (light periwinkle `--accent-banner-border` for each bar, `--accent` for today or the picked bar).
    Their top corners are **4 px**, dropping to **2 px on bars under 12 px wide** (a month or longer of
    daily bars), so thin bars never turn into domes and stay slightly square. Two chart-only tokens:
    `--radius-bar` 4px and `--radius-bar-thin` 2px. Replaces today's `rounded-t-sm` (8 px).
- **g. Text sizes: the boards follow the app.** Neither 18 nor 30 px is a phone size in the app (18 is only
  `--text-heading` on wider screens). On the boards: sheet titles, flags and currency symbols at 18 px
  become **20 px** (`--text-title`, as the app draws them); the 30 px letter in New / Edit category's round
  icon (D4–D7) becomes **28 px** (`--text-ring`).
- **All seven decisions (a–g) are made.**
