# Design system rules

Read this before changing any screen or component. Each rule comes from a
mistake that was made and fixed. Rules marked **(tested)** fail the test
suite if broken; the rest are for you to check.

The source of truth for how screens look is the design canvas:
https://claude.ai/artifact/Ky5Rb42xcoZ24WoeSWGRbj

## 1. Match the design, then prove it

- Build from the board, not from memory. Before calling a screen done, run
  the app, screenshot it at phone width, and compare it **side by side** with
  its board: spacing, sizes, font weights, borders, colours, wording.
- Boards drawn before the colour change use lime. Map lime to the periwinkle
  tokens (`accent`, `accent-fg`, `accent-tint`, `accent-tint-ink`, the bar and
  + gradients). Never bring lime back.
- When redesigning a screen, keep everything that was on it unless removing it
  was agreed. (The Left to spend gauge was once dropped by accident.)
- Check both light and dark mode for every screen you change.
- Run the layout check before calling any screen done:
  `E2E_BASE_URL=http://localhost:3100 npx playwright test e2e/layout.spec.ts`
  (or `npm run test:e2e`). It fails if any text leaves its card, sheet or pill,
  or goes past the screen edge, at phone width with long names. Add every new
  screen and sheet to it. Unit tests can't see layout; this is what catches it.

## 2. Reuse before you build

- Look in `src/components/ui/` (exported from `index.ts`) before writing new
  markup. If two screens need the same thing, it becomes one component there.
- When a shared component replaces an old one, delete the old one and its
  tests in the same change. No parallel versions.
- Current shared pieces include `SegmentedTabs`/`RadioSegments` (one switch
  look via `switchStyles.ts`), `Chip`, `ChoiceChip`, `SearchField`,
  `RowGroup`/`SelectRow`/`InputRow`/`DateRow`, `ScreenHeader`, `BottomSheet`,
  `PopoverMenu`, `AmountInput` (`size="hero"`), `PaceBar`, `Toast`,
  `PeriodPicker`, `TransactionList`.

## 3. One look per control

- **Tabs and switches:** only `SegmentedTabs` (views) or `RadioSegments`
  (settings). Never a one-off tab style or size.
- **The same action looks the same everywhere.** Example: "add an expense on
  this day" is the same dashed row whether the day is empty or full.
- **One symbol, one meaning.** The round + means "add an expense". Other adds
  (like Add category) use a text button.
- **One entry per action in a menu.** Don't offer two items that open the
  same screen (the old "Edit name" and "Change budget").

## 4. Tokens only

- Colours, sizes, radii and shadows come from `src/design/tokens.css`. No hex,
  rgb, px or arbitrary Tailwind values in components. **(tested)**
- Every token has a light and a dark value, and the system-dark block matches
  dark. **(tested)**
- Fill colours (`accent`, `danger`, `warning`, `positive`) are never used for
  text, icons or outlines; use the `-fg` / `-ink` tokens. **(tested)**

## 5. Contrast

- Text is at least 4.5:1 on its background in **both** themes. **(tested
  for the token pairs)**
- On inverse surfaces (`bg-text`: Toast, info notes, the selected calendar
  day) accent text uses `text-accent-inverse`. **(tested)**
- Status (On track, Spending fast, Over budget) is never shown by colour
  alone: always an icon and a word too.
- Each category has its own colour, so chart slices are never confused.
  Miscellaneous is the neutral grey.

## 6. Touch and layout

- Every `grid` sets its phone-size columns (`grid-cols-1` or explicit), or one
  long name widens the whole screen past the edge. **(tested)**
- Never put explanatory text inside a `whitespace-nowrap` label; explanations
  go in a sheet (which renders at the top of the page) or a block of their own.
- All list rows are the same height: build rows with `ListRow`, including
  "add" rows (`tone="accent"`), never a hand-made row.
- Icons come only from `Icon.tsx`, which draws them from Lucide (lucide.dev).
  Need a new one? Add a name there; never import `lucide-react` anywhere else.
  **(tested)** Names are stable: categories save their icon by name. Small marks like the ⋯ dots are solid
  shapes, not hairline strokes, and icon buttons use the main text colour.
  **(tested for ⋯)**

- Every tap target is at least 44×44px. A smaller visible control gets an
  invisible hit area (`relative after:absolute after:-inset-y-1 …`).
  **(tested for switches)**
- Labels on floating pills and one-line messages use `whitespace-nowrap`, and
  the text is measured to fit at 390px wide.
- Text that shrinks to fit (`Money size="fit"`) needs an `@container` around
  it sized to the space it must fit, or it sizes to the whole screen. The
  donut's centre is that container, inset inside the ring's hole. The layout
  check seeds a five-figure month and fails if centre text crosses the ring.
  **(tested)**
- Number entry uses the phone's own keypad (`inputMode="decimal"`), never a
  built-in number pad.

## 7. Sheets and dialogs

- `BottomSheet` renders into `<body>`, so no parent's styles (no-wrap,
  overflow, stacking) reach it. **(tested)**
- Anything longer than one sentence opens in a sheet, not a floating note.
- A screen never has two buttons with the same name.
- `BottomSheet`'s header button: `dismiss="done"` when choices apply at once,
  `"cancel"` when the sheet has its own save button, `"none"` when the body
  already has Cancel/Done or it is a confirmation (`role="alertdialog"`
  defaults to none).

## 8. Dates

- Show picked dates with `fmt.dateLabel` ("Today, 13 Dec", "Yesterday, 12 Dec",
  "Fri 11 Dec"). Never hand-build date text.
- Every date the app fills in for you (voice entries, defaults) can be changed
  before saving, one at a time and all together.

## 9. Lists

- Preview lists show at most 5 (Recent) or 6 (a day) items, then one
  "Show N more" that expands in place, one level only.
- An add row in a list sits at the end of that list.
- Deleting an expense happens in its edit screen, not from list rows.
- Before building or changing what a tap does, find the board for it on the
  design canvas and copy that. Analytics is a real example: board 10f says
  tapping a category row or slice **focuses it in place** (slice thicker,
  others faded, the ring's centre shows that category, tap again to clear).
  It was once wrongly built as a link to All expenses. **(tested)**

## 10. Words

- Plain words people already see in the app. No terms the screen doesn't
  explain ("Needs left", formulas).
- Explanations are one sentence plus, at most, one line of the user's own
  numbers.
- Every string exists in `en-GB.ts` and `zh-TW.ts`. **(type check)** zh-TW uses
  Taiwan wording (設定, 資訊, 登入).

## 11. Next.js

- In this Next.js version, anything that reads data, `params` or
  `searchParams` sits inside `<Suspense>`, or the page fails with
  "blocking-prerender".
