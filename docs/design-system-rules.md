# Design system rules

Read this before changing any screen or component. Each rule comes from a
mistake that was made and fixed. Rules marked **(tested)** fail the test
suite if broken; the rest are for you to check.

The full list of agreed rules is `docs/design/rules.md` (R-numbers); it wins where the two differ.

The source of truth for how screens look is the 15 Dec design snapshot in the repo:
`docs/design/boards/<ID>.png` (the board), `docs/design/source/<ID>.html` (exact values),
`docs/design/inventory.md` (which boards are NEW, redesigned, reference or do-not-build) and
`docs/design/design-system.md` (components and tokens). The decisions and what wins when sources
disagree are in `docs/superpowers/specs/2026-12-15-redesign-design.md`. The live canvas is
https://claude.ai/artifact/Vm8irBABqmkKtrUrGAvCRh; the snapshot is what the build follows.

## 0. How this build is done
- **`pocket.css` is changed in the app and on the canvas together, and logged.** The canvas boards use
  `project/pocket.css`, a copy of the app's design system made by `npm run canvas:css`. Whenever
  `docs/design/canvas/pocket.css` changes (any token in `tokens.css` or `globals.css`), copy the new file to
  the canvas in the same step, and add a change file in `docs/changes/` (Touched: pocket.css) with the file's
  fingerprint and the canvas version. If you can't reach the canvas, write `Canvas: not yet` and tell David.
  On 27 Dec the canvas missed #67's and #69's motion settings for a day because nobody copied them.
  `canvasCss.test.ts` fails when the repo copy is stale and `changes.test.ts` when no change file carries
  its fingerprint.
- **A token name means one thing.** A motion or layout setting never reuses a colour's name. On 27 Dec the
  bar slide stored its starting width in `--bar-from`, the bar's starting colour, so every gradient bar that
  slid to a new amount drew blank (fixed as `--bar-move-from`). `tokens.test.ts` ("one name, one meaning")
  fails when a name in the shared block is also a colour.
- **One to one, never "closest".** If a board shows a component, build that component from
  `docs/design/design-system.md` in `src/components/ds/`. Never stand in the nearest existing piece for it.
- **`src/components/ui/` is gone (Task 14) and stays gone.** Every screen is built from
  `src/components/ds/` (exported from `index.ts`). An import of `@/components/ui` (or `../ui`, `./ui`, or an `import()` of any of them) fails lint
  (`no-restricted-imports` and `no-restricted-syntax` in `eslint.config.mjs`) and the unit tests. **(tested: tokens.test.ts "the old
  component set")**
- **New components only from the spec.** `src/components/ds/` is written from `design-system.md`
  and the boards alone. Behaviour that isn't about looks (money and date formatting, currency,
  focus, screen-reader labels, translations, `Icon.tsx`) moves over unchanged with its tests.
- **Old goes when new lands.** When a screen moves to `ds/`, delete the old component it used in the
  same PR if nothing else uses it.
- **Proved side by side.** A screen is done when its structure check passes (`e2e/boards.spec.ts`),
  the layout check passes, and its side-by-side image (app at 390px next to the board PNG, light
  and dark) is attached to the PR and David has looked at it.
- **Before a pull request** that touches colours, components or screens, with `npx supabase start` and the app
  built and served with `E2E_TEST_CLOCK=1` (`E2E_BASE_URL` pointing at it): `npm run boards:compare` and
  `npm run audit:contrast` (dark, English and Chinese; it must pass). Say in the PR that they ran: neither is in
  CI.
- **Borders by need.** Strong #8A8C99 only on empty text fields, picker rows, checkboxes, the
  empty radio ring and the switch's off track (3.3:1; R74, confirmed 16 Dec, so don't "fix" the switch
  back to the board's lighter grey). **(tested: ds Switch, ds Checkbox)** Pills and choice boxes #C9CBD6, because their words identify them.
  Calendar day cells and card outlines #DEDFE7. Row dividers #ECECF2. Ink 3 is #6E7080.
- **Tips have no icons.**
- **No arrow after an inline text action.** ("Edit", not "Edit ›".)
- **The button matches the question's tense.** A question about what to do gets an action button
  with the amount ("Carry over £373.83", "Split £373.83", "Move £158.20"). A question about what
  already happened gets "Confirm" (H4-8).
- **"Default" and "Suggested" only when we recommend a choice.** They never appear on a question
  about what already happened ("What happened to it?": I still have it / I changed it back / I spent
  it) (H4-8).

## 1. Match the design, then prove it
- Design notes on the canvas are never built. On a board, a dashed yellow box labelled "DESIGN NOTE · NOT PART OF THE SCREEN" (marked `data-design-note` in the board's HTML) explains the screen; it is not UI. The same goes for the canvas's row titles, board titles and sticky notes. Build only what sits outside those notes, and when comparing a screenshot with a board, ignore them.

- A whole flow is checked against its boards, not just the screen you touched. The Trips list and
  trip screen shipped in the old one-page design (Edit and Delete buttons, a donut, a per-day list)
  while every other trip piece matched the new boards; nobody compared them side by side.
- Build from the board, not from memory. Before calling a screen done, run
  the app, screenshot it at phone width, and compare it **side by side** with
  its board: spacing, sizes, font weights, borders, colours, wording.
- When an option is chosen on the canvas, every board that still shows the old
  direction changes with it in the same pass, and the losing options are
  labelled "not chosen, kept to compare". (B7a was chosen for needs and wants,
  but B7, B8 and B9 kept the old bar until they were spotted.) Search the
  boards for the old pattern before calling the choice done.
- Every board we build has a side-by-side image. An unreachable board is a failure, not a
  gap: pick or add the audit account that shows it (`e2e/audit/scenarios.ts`, seeded in
  `e2e/audit/seed.ts`), and only a board of a flow whose task hasn't run may sit in
  `e2e/audit/gaps.json`. (Twelve Task 8 boards were proven only by unit tests until Task 8b.) **(tested: src/design/coverage.test.ts)**
- Copy each row's icon from the board's source, not the nearest-looking one, but a currency icon
  comes from the user's currency, never a hard-coded £: D8's Income and Left over use
  `currencyIcon(fmt.currency)` (the pound for GBP, the euro, dollar and yen signs for EUR, USD and
  JPY, the wallet for NT$ and the naira, which Lucide has no sign for), Savings the piggy bank.
  **(tested: budgetPlan.test.tsx, Icon.test.tsx, every currency)**
- Money is written from `CURRENCIES` (`lib/locale.ts`): never `currency === "GBP"` for "has pence";
  use `hasMinorUnit(currency)` (GBP, EUR, USD, NGN have 2 decimals; TWD and JPY are whole units).
  A message keyed by currency has all six. **(tested: money.test.ts, cashCurrency.test.ts, type check)**
- The red (danger) tip is 14 on 12 of padding, as D10 and H3-10 draw it, not the amber tip's 13 on 10:
  the tones of one component can differ in size when the boards say so. **(tested: ds Tip)**
- The empty state (D11, D12, F7, G6, B11) is a 26 icon in its 56 circle, 12 above the circle, 4
  between the circle's gap and the title, and a body line at most 280 wide. Measure the icon
  inside a circle too: the 20 list icon looked fine until set beside the board.
  **(tested: ds EmptyState)**
- The summary card's rows are 12 apart, except 10 when it ends with a bills or invite row (D1, D1b,
  E4). Every D board follows this, so check a spacing that looks like the canvas disagreeing with
  itself against every board that uses the part before calling it noise. **(tested: ds SummaryCard)**
- A skeleton row copies the skeleton board's own row, not the loaded row it stands in for: SL2's
  category row is two lines beside the circle with the amount centred, and the bar under them
  from the text's edge (12 padding, 8 above the bar). **(tested: BudgetLoading.test.tsx)**
- A `loading.tsx` wraps every route under its folder, so a tab's skeleton sits in a route group
  holding only that tab's page (`expenses/(home)/loading.tsx`, `budget/(home)/loading.tsx`). `/expenses/loading.tsx`
  once put SL1 on the add form. **(tested: src/design/loadingScope.test.ts)**
- No screen opens blank (R111): a page's `Suspense` always has a `fallback` that draws the screen. A form's
  is a ds `SkeletonForm` made of `formLoading.tsx`'s parts, in the same order and sizes as the form so nothing
  moves when it arrives. A row that opens a saved thing calls `keepOpened` as it is tapped, so the fallback
  shows what the row knew. `fallback={null}` left 33 screens empty for over a second on a slow connection.
  - The header goes above the `SkeletonForm` (`LoadingScreen` in `loadingParts.tsx`); one inside it draws nothing.
  - Never write words that will move: nothing goes under a list whose length isn't known, and an amount that
    isn't known is a shape, never £0 or "No payments yet".
  - Read `params` and `searchParams` inside the `Suspense`. A page that awaits them first has nothing to show
    ahead (the fund and debt screens stayed blank even with a fallback).
  **(tested: src/design/noBlankScreens.test.ts, screenLoading.test.tsx, everyScreenLoading.test.tsx, e2e/loading.spec.ts, e2e/loadingScreens.spec.ts)**
- When redesigning a screen, keep everything that was on it unless removing it
  was agreed. (The Left to spend gauge was once dropped by accident.)
- Check both light and dark mode for every screen you change.
- Run the layout check before calling any screen done:
  `E2E_BASE_URL=http://localhost:3100 npx playwright test e2e/layout.spec.ts`
  (or `npm run test:e2e`). It fails if any text leaves its card, sheet or pill,
  or goes past the screen edge, at phone width with long names. Add every new
  screen and sheet to it. Unit tests can't see layout; this is what catches it.

- The open + menu: the dark overlay covers the whole screen, the bottom nav and
  the + button included. Only the menu's actions sit above it. Tapping the
  overlay closes the menu. Its actions stack, top to bottom: Import from a
  file, Add manually, Add by voice (C1, R41; Task 6 had swapped the last two, 16 Dec put them back). **(tested: ds AddMenu)**

- Expense forms (add, edit, voice check, add during a trip): the detail rows sit right
  after Date and look exactly like the Date row (white, 1px border, no shadow, icon and
  grey label on the left, value and chevron on the right). Only rows that apply show:
  Trip (only with a current or coming trip) and Paid from ("Spending money", or a saving fund
  such as Emergency savings or a trip; not for cash). There is no Account row. Then Note, 52 like
  the rows (ds `TextInput size="row"`, on Saving too).
- Date and Repeat share one box (ds `PickerGroup` with `PickerRow look="joined"`), as do Next payment
  and How often on New recurring payment. Cash can't repeat, so Date is then a row on its own. Only rows
  that answer one question are joined: Paid from never goes in the box. The Saving tab has no Repeat.
- Card or cash sits right under the amount, because it decides the amount's currency: ds
  `SegmentedControl size="inline"`, or with two cash currencies or more ds `SelectPill`, which opens
  the Paid with list. Switching keeps the number just typed, but never turns an amount already saved
  into another currency (`switchPaidWith`). What the cash cost takes the caption's place, so the switch
  doesn't move. **(tested: ExpenseForm.test.tsx, expenseFormLogic.test.ts; e2e layout "card or cash")**

## 2. Reuse before you build
- Add category and Add fund share ds `IconPicker` and `ColourSwatches`; a new "add a thing with a
  look" form uses them too.

- Look in `src/components/ds/` (exported from `index.ts`) before writing new
  markup. If two screens need the same thing, it becomes one ds component, written from
  `design-system.md`.
- When a shared component replaces an old one, delete the old one and its
  tests in the same change. No parallel versions.
- Never copy a ds piece's class string into a screen: use the piece. A card's amount is
  `<Money size="card">`, not `text-amount-card` by hand (B1 once had it). **(tested: tokens.test.ts)**
- A detail screen's top row is `ScreenHeader kind="back" centred`: a round Back, the title centred,
  and an optional round action (⋯) on the right. A screen's options live in that ⋯ sheet, not in a
  row of Edit / Delete buttons.
- The ds pieces include `SegmentedControl`, `ChoiceCards`, `ChoicePills`, `CategoryPill`, `Chip`,
  `SearchField`, `PickerRow`, `PickerGroup`, `SelectPill`, `TextInput`, `RowInput`, `TextArea`, `AmountHero`, `Switch`, `Checkbox`,
  `Radio`, `ScreenHeader`, `BottomSheet`, `DatePickerSheet`, `DateRangeSheet`, `ListPickerSheet`,
  `PopoverMenu`, `PeriodPicker`, `Card`, `ListCard`, `ListRow`, `ExpenseRow`, `SummaryCard`, `ProgressBar`,
  `Tip`, `Toast` and `EmptyState`; the list is `src/components/ds/index.ts`.

## 3. One look per control

- **Tabs and switches:** only ds `SegmentedControl` (44 at the top of a screen, 40 in a card, "inline" for Paid with). Never a
  one-off tab style or size.
- **The same action looks the same everywhere.** Example: "add an expense on
  this day" is the same dashed row whether the day is empty or full.
- **One symbol, one meaning.** The round + means "add an expense". Other adds
  (like Add category) use a text button.
- **One entry per action in a menu.** Don't offer two items that open the
  same screen (the old "Edit name" and "Change budget").

- The trip spending chart has one look everywhere, and the length of the trip decides what each bar is:
  one bar per day up to about 6 weeks ("Each day"), per week up to about 4 months ("Each week"),
  and per month after that ("Each month"). Tapping a week or month opens its days or weeks.
  A week bar is that week's average per day, so partial first and last weeks aren't short.
  While the trip is running, the current day or week is highlighted and days still to come aren't drawn,
  so the days so far fill the card (David, 24 Dec: dashed future days squeezed 22 real days into half
  the card). The trip's length still decides day, week or month bars.
  Once it has ended, the biggest day, week or month is highlighted, with a "Biggest …" line.
  Trips of 1 to 3 days keep fixed-width bars, centred. Days with nothing spent get a grey stub.
  Every day so far is drawn, not only days that have expenses: a gap must look like a gap
  (the trip summary only lists days with spending on long trips, so the chart fills them in).
  The scale stops at about 3× the average: a taller bar gets a break mark and its amount.
  Refunds net into their day (no bars below zero). Costs paid before the trip are not in the chart.
  The chart carries a text summary for screen readers.
  Up to 2 weeks of day bars, each bar has its day of the month under it ("4 5 6 … 13"); longer, only
  the start, middle and end ("4 Dec · 25 Dec · 15 Jan"). Never full dates under every bar: they wrap.
  **(tested)**

- An empty state inside a card is centred on one axis: icon (48px tint circle), a short title, one sentence, one button that hugs its label, all centred. Never an icon on the left with text beside it and a button left-aligned underneath: the three pieces line up on different edges and read as unbalanced. The card keeps its normal left-aligned heading above.
- A row that invites you to do something (the summary card's "Add your bills and subscriptions ›", E4) is a link: brand text, semibold, with the chevron. Never ink like a figure row. **(tested, SummaryCard)**
- In a choice card, "Default" stays in brand ink whichever choice is picked; "Suggested" is grey until picked (D9s). **(tested, QuestionCard)**
- A status chip ("On track", "New budget") says something about the categories; with no categories yet, Budget shows no good-news chip (D11). **(tested, budgetSpending)**
- Dividers go only between rows. The last row in a list or card has no divider under it, and a list with one row has none at all. Shared list components drop the last row's divider themselves; never add one by hand.

- The bottom nav's selected tab has its icon filled (`pie-filled`, `gauge-filled`, `settings-filled` in
  ds `Icon`; Expenses fills only the pie slice) and the others stay outlined. The tint is one pill
  under the tabs that slides to the new tab (`tab-slide`), the new filled icon pops in
  (`animate-tab-pop`, 60 ms after the tap, only on a change, not on the first paint) and a tab
  shrinks to 96% while pressed, its icon to 85% (`tab-press`). The timings are tokens
  (`--motion-tab-*`, `--delay-tab-pop`, `--scale-tab-*`), and each piece has its own reduced-motion
  branch, so nothing moves with reduced motion (R80, MX7 C). Never put the tint back on the link
  itself: it then jumps instead of sliding. BottomNav lives in the persistent `(app)` layout, never
  in a page: remounting on each tab loses the slide and the pop. Motion is checked on screen once
  (frame samples in the gallery, dev server only), not only by class names. **(tested: ds BottomNav,
  Icon, tokens)**

- The add screens (`/expenses/new`, `/expenses/voice`) belong to the +, not the Expenses tab: there
  the + is marked (`Fab active`, `data-active`) and no tab is current. The + toggles its menu. On the
  phone the menu sits over a scrim with the + turned into ×; on the rail (768 px up) it drops down
  under Add expense, in the rail, with no scrim and no 64 × button (Add expense, a press outside or
  Escape closes it). Haptics count as motion: no buzz with reduced motion. Every path the old nav
  test named stays in the BottomNav path tests. **(tested: ds BottomNav, Fab, haptic; e2e nav.spec)**

- There is one toast, ds `Toast` (R131, TS2, TS3); `ui/Toast` and the `done` and `detail` props are gone.
  It times itself (4 s, 8 s with Undo), closes on Undo, and replaces any toast already showing, so a
  screen never keeps its own timer for it: clear your state in `onClose`, and give each new toast a new
  `key` (the same words twice are still two toasts). Every `<Toast` outside ds has a `key`: a gone toast with an unchanged key never shows again (the review's and the old Budget notice didn't). Undo or Escape under focus gives focus back (where it came from, else `main`). Undo closes the toast at once, so a failed Undo is
  said on the screen (a `FormError`), never in a toast: the Toast has no error look. The voice Undo
  goes back to the check screen, which removes what was saved and says a failure there in red with
  Try again (R131; David, 22 Dec). A toast that leads back to another screen (B1d's Delete) is kept in
  `sessionStorage` and taken once by the screen it lands on (`expenseToast.ts`, like `budgetToast.ts`). With a nav it sits 100 above the bottom (`above-nav`), without one 24
  (`bottom`), in a form just above the buttons (`inline`). **(tested: ds Toast, design/toast)**

- A recurring payment added on its due day is an ordinary expense (R38a): its row says "Automatic"
  under the amount (where Card goes), its screen one grey line with the repeat icon under the amount,
  "Added automatically on its due day". The database's `unchecked` flag is never shown: no badge, no
  amber calendar chip (CalendarDay has no such tone), no Mark as checked. "Automatic" is a rule's own
  payment (`recurring_rule_id` and source `recurring`, `isAutomatic`), not `unchecked`, which an edit
  clears. The spent total on Expenses is a block of its own, so the bills chip is always under it.
  **(tested: TransactionList, expenses, ExpenseForm, CalendarDay, expensesUpcoming, expenses.db; e2e
  layout.spec bills chip)**

- A running trip's status comes from `tripPace` (calc): Used up (red) once more than its spending
  money is spent; from day 3, Spending fast (amber) when the average a day so far would use up the
  money before the end; else On track. Never amber on days 1 and 2 (R30). **(tested: calc tripPlan,
  TripPlanCard)**

- Two different figures never share a label. D10's "Over budget by" is the whole budget (spent −
  spending money); D13's is what the over categories come to, so it says "Categories over by"
  (各類別共超出). **(tested: coverOverspend, wording)**

- One budget, one spending money. "Over-allocated" compares the categories with the same figure D8
  shows: income − savings + the whole carry (leftover from the last budget, a leftover waiting for
  its review, money moved in from savings). Once D8 gives every pound a job, the Budget tab never
  reads Spending fast for allocation. **(tested: calc budget, leftoverChoices.db, cover.db)**

- Buttons have five looks: primary, tonal, text, danger and **outline** (an empty state's invitation inside a card,
  full width and 44 tall, a `border-control` outline and brand text: D8e's "Add a category"). Build no other
  outlined link by hand. A bar that splits a total with no good or bad in it (D8's "in categories" and "for
  anything") is `ProgressBar tone="plain"`, one flat fill in `--bar-from` (#4A5BD9 light, #6E7CF0 dark, as DK-D8s), never the pace gradient (R124).
- A bar's colours follow what it shows (26 Dec). **One value** (Left to spend, a trip budget, Needs, Wants) is the
  brand gradient, `ProgressBar`'s default; Needs and Wants are two meters against their guides, not a split, so
  they don't get colours of their own, and a side past its guide is `tone="over"` (red). **Two parts of one
  whole** (How you paid) is `SplitBar` in the split pair, `--split-1` card and `--split-2` cash, checked for colour
  blindness, never the gradient (it blurs where one part ends). Each amount beside it gets a `SplitSwatch`, so
  colour is never the only key. The old cash colour, brand 2 beside brand, was too close to tell apart.
  **(tested: NeedsWantsCard, SplitBar, TripSummaryTab, tokens "split pair")**
- A toast that follows a move to another screen (D13o → the budget's D1m) is kept in `sessionStorage` by
  `budgetToast.ts` and shown once by the screen it lands on, with a `key`, like any other toast. **(tested:
  coverOverspend, budgetRedo)**

## 3b. Forms

The Add expense form is the standard for every form (audit:
`docs/superpowers/specs/2026-12-13-form-audit.md`).

- Text you type is 16 px or bigger, in every field. iPhone Safari zooms the whole screen into a
  field whose text is under 16 px when you tap it (David's recording, 26 Dec: "Your bank took" on
  Take out cash, then 15 px like a list row). The row size is now 16 px too, so there is no 15 px
  anywhere (David, 26 Dec); a label beside a field can be smaller, the typed text can't. Don't stop the zoom with `maximum-scale` in the viewport: that also stops people
  pinching to zoom on Android. **(tested: src/design/inputZoom.test.ts reads every input and
  textarea)**
- Every field shows focus on its own, not only through a caption some screens pass. The hero
  amount (AmountHero) has no box, so a brand line under it lights while it has focus; at rest it is
  invisible and takes no room, so the boards don't move. B10, C10, E7 and E8 had no focus cue but
  the caret. **(tested: ds AmountHero)**

- A form row's label (Date, Currency, Paid from) stays on one line; a long value truncates
  instead. "Paid from" wrapped onto two lines beside a long trip name. The layout check flags any
  `[data-row-label]` that wraps.
- A switch in a form is ds `Switch` with its label, in a row with the same padding as the rows around
  it (the New trip budget switch once sat flush to the edge).

- A full-screen form uses `ScreenHeader kind="close"` (✕ on the left, title centred) and is
  listed in `ds/focusedRoutes.ts`, so the bottom bar never covers Save.
  **(tested: the layout check fails when anything covers a Save button; it caught
  New fund and New debt)**
  **(tested)**
- Its buttons are ds `Button size="bottom"`: a full-width primary Save at the bottom, a tonal second
  button beside it that hugs its label (`hug`), and on the edit version the `danger` Delete.
- The form's main amount is ds `AmountHero`. Only lists of amounts (budget lines) use a small field.
- Dates are a `PickerRow` that opens `DatePickerSheet` (PK1), or `DateRangeSheet` for a start and an
  end. Never a browser date box with a label above.
- The expense form's Name is `size="row"`, 52 like the picker rows under it (C2, B10, E8).
- Name and note are ds `TextInput` with a placeholder, or a `RowInput`. Other options are `PickerRow`s
  that open `ListPickerSheet` (PK2). There is no dropdown.
- One explanation line per form, in the tinted box.
- Category chips on a form are locked to two lines. Show as many as fit, in order
  (suggestion first, then most-used), and put More last on line 2. Everything that
  doesn't fit is in More. Never let the chips wrap to a third line, at any width or
  in any language.
- An amount field groups thousands as you type, as the boards show them ("£2,000", "NT$1,000,000"),
  and hands back the number without them: `AmountHero` does it for every form. New trip's budget read
  "£2000" against H1-10 and H1-13's "£2,000". **(tested: `AmountHero.test.tsx`, `TripForm.test.tsx`)**
- An amount field that starts filled shows the amount as the boards do, with the currency and
  separators (`fmt.money`: "£4,286.23", or `fmt.moneyTrim`: "£400"), and reads either form back.
  A typed £0 is an amount, not a mistake: optional amounts parse with `fmt.parseOptional`
  (`fmt.parse` refuses 0, which made "Savings £0" block Save budget). **(tested:
  `budgetPlan.test.tsx`, `coverOverspend.test.tsx`, `CategoryForm.test.tsx`)**
- A form with a fixed footer (its button, and a toast above it) keeps room at its end that follows the
  footer's real height, measured, never a fixed `pb-*`: New trip's toast made the footer taller than its
  `pb-28` and covered the Spending money card H1-13 is about. **(tested: `TripForm.test.tsx`, e2e layout
  "New trip's toast never hides the form")**
- A draft list that changes the dates it sits in follows them: New trip's draft stops are cut to new
  dates and those wholly outside go, with a line saying so, so Create never saves dates the form didn't
  show. **(tested: `TripForm.test.tsx`)**
- A picker row's label sits in the fixed 124 so a form's values line up; a label that needs more (A2's
  "Home currency" with its icon) takes `PickerRow wideLabel`, never a cut label ("Home curren…" in the
  first A2 side-by-side; then I6's "Weekend or ban…", fix round 1). Truncation isn't overflow, so the
  layout check's `cutLabels` looks for a `data-row-label` (or the text inside it) whose content is
  wider than its box. **(tested: `PickerRow.test.tsx`, `BudgetDates.test.tsx`; e2e layout "Settings" and
  "sign-in and setup", `cutLabels`)**
- A screen that streams in after its shell (setup, inside `<Suspense fallback={null}>`) is waited for
  by what it shows, not by the page load: the layout check found an empty body after `reload()` and
  then waited on a field that never came. **(e2e: `layout.spec.ts` and `audit/shots.ts` wait for A1b or
  step 1)**

## 4. Tokens only

- Spacing is on the scale 2, 4, 8, 12, 16, 20, 24, 28, 32 (in Tailwind `0.5` or a whole step), never in
  between: no 6, 10 or 14, decided 28 Dec against five public design systems
  (`docs/design/audit/2026-12-28-off-system-values.md`). A full-width card is **Normal** (16 inside, 12
  between parts), a side-by-side card is **Compact** (12 inside, 8 between). **(tested: `spacingScale.test.ts`)**
- A chart bar is a solid fill, never the gradient (that's for single-value bars, R86), with
  `rounded-t-bar` (4) or `rounded-t-bar-thin` (2) once there are 26 or more bars, so thin bars never
  turn into domes. **(tested: TripDayChart)**

- Colours, sizes, radii and shadows come from `src/design/tokens.css`. No hex,
  rgb, px or arbitrary Tailwind values in components. **(tested)**
- Every token has a light and a dark value, and the system-dark block matches
  dark. **(tested)**
- Fill colours (`accent`, `danger`, `warning`, `positive`) are never used for
  text, icons or outlines; use the `-fg` / `-ink` tokens. **(tested)**

- Type sizes have a phone and a desktop value under the same name (`title`,
  `heading`, `total`, `display`, `hero`, `hero-cents` step up from
  768px). Don't add `md:text-…` bumps for these; body and small text stay the
  same everywhere. **(tested)**
- An amount that must fit a space (the ring's centre) uses `Money size="fit"`
  (or `fitTitle`) inside an `@container`; without one it measures the whole
  screen and never shrinks. The layout check tries £123,456.78 in English and
  Chinese. **(tested)**

## 5. Contrast

- Text is at least 4.5:1 on its background in **both** themes. **(tested
  for the token pairs)**
- On inverse surfaces (`bg-inverse`: Toast, info notes, the selected calendar
  day) accent text uses `text-accent-inverse`. **(tested)**
- Status (On track, Spending fast, Tight, Over budget) is never shown by colour
  alone: always a word, and an icon too where the board draws one or no board draws it (Tight
  has a ⚠). **(tested: budgetSpending, Tight)**
- Red status means money actually spent past a limit: "Over budget" only when more than the budget
  is spent (left to spend below zero). Essentials and bills still due that don't fit in what's left
  are an amber "Tight" (有點吃緊), a heads-up, never red (R12, 16 Dec). **(tested: calc budget,
  budgetSpending)**
- Each category has its own colour, so chart slices are never confused.
- A category's or fund's colour is worked out once, with `categorySeries` over the
  whole list, and that same colour is passed to every screen that shows it. Never
  `parseColour(x.colour) ?? 1` on its own: an item with no saved colour then
  shows one colour in the list and another on its own screen. (A new fund was
  purple in the Saving list and blue on its screen.)
  Miscellaneous is the neutral grey.

- **Dark is the same tokens by role, never a colour from a DK board picked per screen (R90, Task 13).** The DK
  boards were made by a converter that swaps each colour by role, and a colour with two roles in light comes out
  wrong: white is the card *and* the text on a brand button (DK-C2's Save, DK-PK1's selected day came out
  #1B1C23 on brand, 3.1:1); Ink is the text *and* the toast surface (DK-D1's today marker came out #2E3040 on its
  track, invisible). Use the role's token: `text-accent-ink` on brand, `bg-text` for the marker. A colour on a
  DK board that is no token's dark value is checked against DS7 before it's built. **(tested in CI:
  `src/design/contrastPairs.test.ts` measures, from the token values in both themes, text set on a fill (4.5:1),
  each category's icon on its tint and every chart and progress mark on its track or surface (3:1). Checked before
  a pull request, not in CI (it needs the local stack and takes about 15 minutes): `npm run audit:contrast`
  measures the real screens in dark, English and Chinese: every text 4.5:1 (3:1 large); 3:1 for every icon (its
  largest shape), each slice of an SVG chart, every HTML mark marked `data-bar`, `data-fill`, `data-guide`,
  `data-before` or `data-elapsed`, a switch's track, and the edge of a text field (the input, or its wrapper
  marked `data-edge`), an empty checkbox or radio ring. Picker rows, pills and choice boxes aren't measured (their
  words name them). It fails a shot whose steps stop short, and lists colours that aren't a token's value.)** A
  new chart or progress mark carries one of those `data-*` marks, and a wrapped field `data-edge`, or the audit
  can't see it. A pair drawn below the bar is built as drawn only when it is in `src/design/drawnBelow.ts`, tied
  to the component that draws it (its `data-drawn`), with its boards, and logged for David; both checks accept it
  only on that component, only for marks, and nothing else. A deliberate fade carries `data-faded` (B8), or it is
  judged as shown.
- **Audit steps use the screen's own words.** A shot's steps in `e2e/audit/shots.ts` find what to tap by role
  and the variant's messages (`words`, `rx` in `e2e/audit/say.ts`), never English text: 38 Chinese shots stopped
  on an English label and were measured on the wrong screen. **(tested: the audit fails a shot whose steps stop
  short)**
- A category's icon circle is its slot's DS7 pair: `bg-cat-tint-N` with `text-chart-N` (`categoryTint`,
  `categoryInk`), never a wash of the chart colour (`bg-chart-N/15` gave dark circles a grey cast beside DK-D1's
  deep tints). **(tested: tokens.test.ts "category pairs", IconCircle)**
- A selected or focused edge (a picked choice box, pill or day, a focused field, a ticked box, the picked radio) is
  `--accent-selected`, DS7's Selected border (#7D89FF dark), never `--accent-fg` (#97A3FF, for brand text,
  icons and focus rings). The two are the same in light, so only dark shows the slip. **(tested: tokens.test.ts,
  every ds control's test)**
- A mark drawn on a category's own colour (the picked swatch's check) is `text-chart-ink`, never white: dark's
  series colours are light. **(tested: tokens.test.ts, IconPicker.test.tsx)**
- No theme chosen means System: a dark phone gets dark from the first paint (R56). **(tested: theme.test.ts,
  e2e/theme.spec.ts)**
- Every DK board has its dark side-by-side: `npm run boards:compare` writes `compare/<ID>-dark.png` with the DK
  board beside the app, and a DK board's screen may never be a gap. **(tested: coverage.test.ts "every dark board",
  compare.spec.ts's last test)**
- The side-by-side shoots the screen at its full height as one tall phone, after every short animation has
  finished (`shoot` and `settle` in `e2e/audit/harness.ts`): a full-page capture left the nav and a toast where the
  first screen ended, over the list, and caught B1d's toast half arrived.

## 6. Touch and layout

- Every `grid` sets its phone-size columns (`grid-cols-1` or explicit), or one
  long name widens the whole screen past the edge. **(tested)**
- Never put explanatory text inside a `whitespace-nowrap` label; explanations
  go in a sheet (which renders at the top of the page) or a block of their own.
- All list rows are the same height: build rows with `ListRow`, including
  "add" rows (`action`), never a hand-made row.
- Icons come only from `Icon.tsx`, which draws them from Lucide (lucide.dev).
  Need a new one? Add a name there; never import `lucide-react` anywhere else.
  **(tested)** Names are stable: categories save their icon by name. Small marks like the ⋯ dots are solid
  shapes, not hairline strokes, and icon buttons use the main text colour.
  **(tested for ⋯)**

- Every tap target is at least 44×44px. A smaller visible control gets an
  invisible hit area (`relative after:absolute after:-inset-y-1 …`).
  **(tested for switches)**
- In `src/components/ds`, a control under 44 (radio, checkbox, chip, pill, switch, a tip's action,
  Undo, a segment inside a card) takes `hitArea` from `ds/hitArea.ts`: a centred 44×44 `after:` layer.
  Never put `truncate` or `overflow-hidden` on that control itself, or the layer is clipped back to
  the visible size; truncate an inner `<span>` instead (a segment's label once clipped its own target).
  **(tested: every ds control's test checks its 44 target)**
- A `Tooltip` sits in a `relative` box that holds only the bar it points at, not the bar's padding:
  it hangs from that box's bottom edge (`top-full`), so a padded wrapper pushes it away from the bar.
- `src/components/ds` has no arbitrary Tailwind values (`w-[…]`, `grid-cols-[…]`) at all; a size the
  tokens lack is added to `tokens.css` first (switch, radio, checkbox and `rounded-check` were).
  **(tested)**
- A field or control never carries `flex-1` on itself. In a column (`flex-col`) its basis becomes 0
  and an `h-input` field collapses to a sliver (the ds `TextInput` did, in the gallery's Picker
  block). When it shares a row with something, wrap it in a `min-w-0 flex-1` box. **(tested: TextInput)**
- A choice box or field shows its 1.5 selected border with `border-selected` (a `@utility` over the
  `--border-selected` token), never `border-[1.5px]`.
- A ds `Chip` never wraps: it is `whitespace-nowrap` and doesn't shrink, so the text beside it gives way
  ("£3 a day more" once broke over two lines). A chip you read carries `data-badge`. **(tested: ds Chip;
  `wrappedButtons` checks every `[data-badge]`)**
- Labels on floating pills and one-line messages use `whitespace-nowrap`, and
  the text is measured to fit at 390px wide.
- A button's label is one line. ds `Button` (with or without `href`) never wraps
  (`whitespace-nowrap` in `buttonClasses`); two buttons side by side at phone
  width each take half the row (`flex-1`) and their labels
  must fit at 390px, or they stack. ("Skip this month" once wrapped to two lines.)
  **(tested: `wrappedButtons` in `e2e/layout.spec.ts`, on every screen)**
- Number entry uses the phone's own keypad (`inputMode="decimal"`), never a
  built-in number pad.
- Text in a round space (the ring's centre) must fit the circle, not just its
  square box: a circle narrows towards the top and bottom. Keep the centre to a
  few short lines, truncate long names to one line, and check the focused state
  too. **(tested: the layout check measures every line against the hole)**
  An amount sized to fit never fills the box's full width either: `Money size="fit"`
  shares the width at 0.6em a character, so even a short total (£307.00) at its
  largest keeps its corners inside the circle. **(tested: layout check, ring)**
- A chart that a design shows as tappable is built tappable: tapping a slice or
  its row focuses that category (the slice thickens, the rest fade, the centre
  shows its name, amount and share); tapping again goes back. **(tested)**
- A label that sits above a bar (a trip chart's capped day, "£214") belongs to the chart's box, not
  the bar: the box leaves room for it at the top (`pt-4`), so the tallest bar's label never leaves the
  card. It once sat inside the capped bar and stuck out above the card on a cold server.
  **(tested: layout check, "nothing spills out of a trip's screen while away")**

## 7. Sheets and dialogs

- `BottomSheet` renders into `<body>`, so no parent's styles (no-wrap,
  overflow, stacking) reach it. **(tested)**
- Anything longer than one sentence opens in a sheet, not a floating note.
- A screen never has two buttons with the same name.
- `BottomSheet`'s header button: `dismiss="done"` when choices apply at once,
  `"cancel"` when the sheet has its own save button, `"none"` when the body
  already has Cancel/Done or it is a confirmation (`role="alertdialog"`
  defaults to none).

- A sheet's Done (or Cancel) is a text action, 16/600 in brand, never a filled pill, with a 44 × 64
  tap area (`h-icon-button min-w-sheet-action`; R76, D6). The icon picker offers all 45
  `CATEGORY_ICONS`. **(tested: ds BottomSheet, categoryIcon)**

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
- A total row under a list shows only when the list has two or more items.
  With one item, that item already is the total.
- Every list section is one card, whatever the tab: Categories, Funds,
  Debts and Coming up all look the same. The title (17px, semibold) and
  its action ("Add category", "Add fund", "Add debt") sit inside the card's
  top row, never above the card. There are no extra uppercase group labels
  ("YOUR FUNDS"). Rows share one shape: 40px icon circle, name and amount
  on one line (the name truncates, the amount never wraps), a 6px bar,
  then a muted line, with ⋯ at the end when the item can be edited.
- The screen title is the same size on every tab of a screen (22px):
  switching Spending, Saving and Debts must not make "Budget" jump.
- Every list has an empty state, designed with the list: the card stays,
  with a centred message and the list's add action inside it.
- A list's rows are divided by a line between them; the last row has none unless a
  "See all" or "Show less" follows it inside the card (D3 drew a stray line under the
  last expense).
- A row's ⋯ opens a `PopoverMenu` beside it (D2), with the item's name as its title and
  Delete last in red after a divider; it never opens a sheet. Its rows are 44 tall (`h-menu-row`), not
  the 52 of a picker row (R79, confirmed 16 Dec). **(tested: ds PopoverMenu)**
  Every item stays on one line, left-aligned: the card is as wide as its longest item (the boards draw 210 to
  236), never a fixed width (audit 24 Dec:
  "Move to another fund" wrapped onto two centred lines). **(tested: ds PopoverMenu, e2e layout `wrappedButtons`, which checks menu items)**
  No ⋯ menu has a name at the top. F1, F2, G1, G2 and G6 draw none; D2 and D2o draw the category's, but David chose none
  for every menu (24 Dec), so the board loses there. `PopoverMenu` has no `title`. **(tested: ds PopoverMenu, savingTab, debts)**

- Dates in English say "Sep", never ICU's "Sept": every month is three letters (R38). **(tested, calc/dates)**
- A group in a list goes largest first unless the board says otherwise (E2), and a group's total is the sum of its own rows, never a figure from another group. **(tested, recurringScreens)**
- Delete beside Save is the ds `danger` button (grey fill, red label, hugging it). Never colour a tonal button with `className`: className is for layout only. **(tested, ds Button)**
- A category pill's icon is the pill's own text colour, brand-dark when selected, never the category's colour (C2, B10,
  E8). **(tested, ds CategoryPill)** A pill that can be selected keeps room for its bold name, so a tap never moves the
  others. **(tested: layout check, "tapping a category pill moves none of the others")**
- A pill that does something (More) is an action pill: `CategoryPill` without `selected`, so it has no pressed state. **(tested, ds CategoryPill)**
- A confirmation before something that can't be put back is a ds `BottomSheet` with `role="alertdialog"`. **(tested, ds BottomSheet)**
- A confirmation sheet says what it will do in its body, passed as the sheet's `description` so it is the dialog's accessible description. **(tested, ds BottomSheet)**
- Every confirmation has the same two buttons (H4-7): the ds `danger` button naming what goes ("Delete fund", "Delete payment", never a bare "Delete"), then a `text` button "Keep it" (`m.common.keepIt`; "Close" when there is nothing to confirm). Never a blue or grey button, never "Cancel" (audit 24 Dec: five confirmations differed). **(tested, design/confirmations)**
- Remove from budget never asks first, wherever it is offered: it happens at once and the budget shows the toast with Undo (R131, R138). A category's ⋯ is the same on Budget and on its own screen: Edit · Move money · Remove from budget, or Delete category when nothing uses it (R12, D2o). **(tested, categoryScreen)**
- A sheet that changes something (Pause until…) acts only on its own Done or confirm button. A tap outside, Escape or the close button only closes it (E7 paused on close). **(tested, ds DatePickerSheet `onDone`, recurringScreens)**
- A list of rows sits in the ds `ListCard`, and a card that asks a question uses `BannerCard`'s surface (`bannerSurface`). Never rebuild a card from `rounded-lg bg-card shadow-card`. **(tested, ds ListCard)**
- Any other white card (a summary, a chart, a calendar) is the ds `Card` (`padding` card, list or sides, `layout` for what is inside). Task 10 found seven hand-built in B and moved them; the files of flows still to do are listed in `src/design/cards.test.ts` and come off as their tasks run. **(tested, design/cards)**
- An amount in the ring's hole is `Money size="fitRing"` (28, smaller for a long amount; the Donut centre is a size container), never a fixed text size: a £123,456.78 total poked out of B7a's ring. **(tested, ds Money, ds Donut, e2e layout)**
- The hero amount shows it is being typed by its brand caret and the typing caption ("Typing on your phone’s number pad", C3, C9), never a focus box round the amount. **(tested, ds AmountHero)**
- Pills inside a sheet (C14's Check this one) are words only, the row's own category first and then the most used; the Add form's pills keep their icons (C2). **(tested, VoiceEntry)**
- A step that is being worked on (C12's reading) shows the `working` icon circle: brand-filled with the loader, not a tinted idea bulb. **(tested, ds IconCircle)**
- A `ListCard` that starts with a row, not a heading, is `startsWith="row"` (4 above and below, E7). One under a heading has none on top (E1, E2). **(tested, ds ListCard)**
- An error line is the ds `FieldError` (under its field, 13 danger ink, the field's `aria-describedby` points at it,
  or `announce` when nothing does) or `FormError` (the one line above the buttons). Never a hand-built
  `<p className="text-caption text-danger-fg">` (Task 9 left eight in the E forms). **(tested: ds FieldError)**
- A recurring payment shows the amount of its next payment (`nextPence`), not today's price. Once a new price is set from a date, the next payment is charged at that price everywhere (E2, E7, Coming up). **(tested, recurringScreens, recurringEdit.db)**

## 10. Words
- Every label, heading, button and sentence on a mockup or screen goes through the UX copy skill (`design:ux-copy`) before it is shown: plain words, as short as they can be while staying clear, and the same word for the same thing everywhere. Prefer a concrete date ("by 23 Dec") over a phrase ("before payday", "this budget"). Recurring payments use exactly "Left to pay" and "Paid" (mirroring "Left to spend"), with the period shown once nearby.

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
- A server file (page, layout, server component) renders "use client" components but never calls a
  function from a "use client" file: on the server it is only a reference and the page throws "Attempted
  to call … from the server" (Task 12: F6's page imported its trip filter from MoveToFunds). Put shared
  helpers in a file without "use client". **(test: `src/design/clientImports.test.ts`)**
- Paid from never defaults to a pot that can't pay the expense, and Save refuses one picked by hand:
  "Taiwan holds £0.00. Choose Spending money, or add money to Taiwan first." A trip with no money set
  aside left its £131 Decathlon expense "From Taiwan", so it came out of neither the pot nor the budget
  and the left-over figure was £131 too high. The server checks it too (voice entries fall back to
  Spending money). **(tests: `src/components/ExpenseForm.test.tsx`, `src/lib/data/funds.db.test.ts`)**
- Take out cash follows the same rule: on a trip's dates it defaults to the trip's pot only when the pot
  holds the pounds, otherwise "My monthly budget"; a short pot picked by hand is refused with what it
  holds. Cash itself is never blocked. **(tests: `src/components/cash.test.tsx`,
  `src/app/(app)/expenses/cash/actions.test.ts`)**
- A value the person can't change is shown, not offered: `PickerRow look="fixed"` (Card raised fill, no chevron, no button). H3-14n's Paid from on a trip with no budget is always "My monthly budget" (R141).
- A trip with no budget shows its cash once, in the Balance card under the top card (R140, H3-5n); How you paid then says only “Cash £19.23”, never the cash left again. A trip with a budget keeps its Trip money and Cash mini cards. **(tested: `TripSummaryTab.test.tsx`, `BalanceCard.test.tsx`)**
- A form that starts from its link (`?date=`, `?place=`, `?name=`) is keyed by that link. Next keeps a visited screen alive (cacheComponents), so without a key, tapping a day on the calendar reopened Add expense with the last visit's date (often today). `src/design/linkKeyedForms.test.ts` lists these screens.
- A form that edits something saved is keyed by the saved values (`savedKey`). Next opens a visited screen with its last copy, then sends what's saved now, and a form without a key keeps the old values: a category's £220 reopened as £200, and Save would have put £200 back. **(tested: `linkKeyedForms.test.ts`; e2e `editForms.spec.ts`)**
- A form that adds something and then leaves with `router.push` sits in `FreshAfterSave` and calls `useMarkSaved()` once saved, or it reopens filled in with what was just added and Save adds it twice (Add by voice did). Left without saving, it keeps what was typed. A save that ends in the server's `redirect` already starts fresh. **(tested: `FreshAfterSave.test.tsx`, `linkKeyedForms.test.ts`; e2e `addForms.spec.ts`)**
- **A sheet or menu that closes leaves a copy to animate out (`leaveBehind`, R143, R146).** Most screens close a sheet
  by no longer rendering it, so the real one can't stay. It goes at once, as before, and a copy that can't be tapped,
  focused or read out slides away. Never keep a closed sheet mounted for its exit, and never add a timer for it.
  **(tested: ds leaveBehind, BottomSheet, PopoverMenu; e2e motion.spec)**
- **A bar or big amount that should show it changed takes `remember` (R147, R149).** Name the thing and its budget
  (`row:<period start>:<category id>`), so another budget's figures never slide or fade in. The same item on two
  screens gets two names. A row's `ExpenseRow` takes the expense's `id` for its tint (R148).
  **(tested: ds lastSeen, justAdded; e2e motion.spec)**
- **Screens slide by address, not by link (R150).** `ScreenSlide` in the app layout works out the way from
  `slideBetween`. A new focused screen goes in `focusedRoutes`, which also makes it slide in as deeper. Don't add
  another `<ViewTransition>` without rerunning e2e motion.spec: the whole-page picture is shown against React's
  default. **(tested: screenSlide, ScreenSlide; e2e motion.spec)**
- **Back and Close: give `ScreenHeader` a `backHref`, never `router.push` (R151).** It goes back in the history
  when you came from that screen, which keeps its place. **(tested: trail, slideBack, ScreenHeader; e2e back.spec)**
- **Anything new you can tap takes `press`, or `press-row` for a row in a card and `press-fill` for a row with its own
  box (R145).** Never write a one-off `active:` style. **(tested: ds press)**
