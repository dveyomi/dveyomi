# Pocket design system (15 Dec 2026)

The written spec behind the design-system boards DS1–DS4 and DS7 (images in `docs/design/boards/DS1.png` … `DS7.png`). Where this file and a screen board disagree, ask David; where this file and the old `src/components/ui` disagree, this file wins.

Screen IDs (D1, C2, H4-8 …) are boards in `docs/design/inventory.md`.

## DS1 · Foundations

Colour, type, shape and the rules behind every screen. Each block links to screens that use it.

### Colour

One brand colour, three inks, greys for surfaces, borders and lines; every text pair passes WCAG AA, borders of things you tap pass 3:1. A dark set of the same tokens is on DS7. Semantic colours only for status: green = on track or left, amber = heads-up, red = over.

### Type

Geist only. Weights 400, 500 and 600; no 700. Money uses tabular figures so columns line up.

No 15 px (26 Dec): body text and list rows are both 16 px (`--text-body`, `--text-row`); rows keep tighter lines (1.3 against 1.5). Every field's typed text is 16 px or more, or iPhone zooms in when it's tapped. Where a board or a spec below says 15 (a row title, “title 16/600”), build 16.

### Category colours

Every category has a tint for its icon circle and an ink for the icon. Same pair everywhere: list rows, pills, charts.
Used on: D1, D9, B7e, F1

### Radius, space and shadow

Pills and buttons 999. Cards 20. Bottom sheets 24 on the top corners. Inner cards 16. Fields, tips and pickers 12. Calendar cells 10. Screen padding 16, gap between cards 16, inside a card 12.

Spacing scale (28 Dec): 2, 4, 8, 12, 16, 20, 24, 28, 32 and nothing in between (no 6, 10 or 14). Two card sizes: **Normal** (full width) 16 inside and 12 between its parts; **Compact** (side by side, choice boxes) 12 inside and 8 between. Fields, rows and buttons are 16 inside (card buttons 24, as bottom buttons); pills and tips 12; an icon and its label 8; an icon circle and its text 12; two buttons side by side 8. Chart bars have solid fills and 4 corners at the top, 2 once there are 26 or more bars.

### Money and words

Rules every screen follows.
Used on: C13, CT13, H3-5, H4-2

## DS2 · Actions and controls

Everything you tap. Each block links to the screens that use it.

### Buttons

Primary: 52 tall when it is the screen’s main action at the bottom; 48 when it sits inside a card or an empty state (decided 15 Dec). Brand fill, one per screen, says the action and amount. Tonal: grey fill for the second choice. Text link: brand, 44 tall, for “Decide later”. Tint: brand tint fill and ink, 44 tall, the one action beside a balance (X-CashC’s Take out cash, 24 Dec).
Used on: B11, A4, D11, H3-5n

### Balance card

One row in a white card (radius 20, 16 padding): a 40 icon circle, the amount (17/600) over one line (13, Ink 2), and a Tint button on the right. H3-5n’s Cash row on a trip with no budget (R140): “£103.18 · NT$4,215 cash left · Take out cash”. A trip with a budget keeps its two mini cards.
Used on: H3-5n, H4-15

### Segmented control

Fill track, white selected pill with a small shadow. 40 tall inside cards, 44 at the top of a screen. Sits next to what it changes (inside the split card on F6, F6b, D9d).

### Icon buttons and the + button

44 round, Fill grey. Back (‹) on pushed screens, Close (×) on forms and sheets. The + button is 64, brand gradient, always bottom right next to the nav. It shrinks to 92% while pressed. Its menu springs open: the + turns into ×, the actions rise out of it nearest first, 40 ms apart, widest action at the top; closing plays it backwards in 0.16 s. Tokens `--motion-fab-*`, `--ease-fab-spring`, `--scale-fab-press` (R41, R142, X-FAB-A).

### Category pills

40 tall, white with a light Control border (#C9CBD6); selected = brand tint, brand border, brand-dark text. Icon on the left. At most two lines on a phone: show the top four and “More”.

### Small chips

Two sizes (15 Dec). 24 for tags and status that you read: “Now”, “+£100”, “Pays off a debt”, 🇹🇼 Trip. 28 for chips you tap, like “£122.98 in bills by 23 Dec”. Category pills that pick a category stay 40.
Used on: H3-16, H1-13, E1, B1, CT13

### Switch, radio and checkbox

Switch 51×31 for on/off settings. Radio 22: filled brand ring when picked, a 2px #8A8C99 ring when empty (3.3:1, 15 Dec). Checkbox 24, radius 6, for picking many (voice review).

### Action inside a tip

✓ Decided (15 Dec): a Brand text link (14/600), no pill, on every tip. The white-pill exploration was not chosen.
Used on: D9

## DS3 · Cards, rows and feedback

The building blocks inside a screen. Each block links to the screens that use it.

### Summary card

White card, radius 20. Label (13, Ink 2), big amount (34), bar, then ONE line (14), tappable: the daily amount and days left, “£189.86 a day · 11 days left” (15 Dec). Daily amount = (left to spend − essentials still to buy − bills still due in want categories) ÷ days left; a bill in a need category is already in essentials, never taken off twice. Tapping the line opens the “how it’s worked out” sheet (D1i). No “spent” line: the bar shows it, and tapping the bar shows the tooltip. Bills row at the bottom: “£122.98 in bills by 23 Dec · 5 payments ›”.
Used on: D1, D1i, D1c, D2, E4

### Question card

New (15 Dec). One card for every “what now?” moment: label + amount (34), one line of context (13, Ink 2), a divider, the question as a title (17/600), choice boxes (52, radius 12, light Control border; selected = brand tint, 1.5 brand border), then the primary button (says the action and amount) and Decide later, both inside the card. “Default” / “Suggested” only when we recommend a choice; never on a question about what already happened (H4-8). Keep the button in the question’s tense: a question about what to do gets an action button (“Carry over £373.83”); a question about what happened gets “Confirm” (H4-8).
Used on: D9, D9s, H4-2, H4-8

### Leftover: after you choose

New (15 Dec). Right after: a green line in the summary card (14/600, tick, divider above) and the toast with Undo. Coming back later: a quiet row, amount on the left (Ink 2), where it went on the right. In a new budget nothing shows on the budget screen; the left over appears once, in the plan (D8). No Change link: Undo is the way back, Move money after that. Not decided yet: an amber “Action required” pill on the banner card.
Used on: D9c, D9r, D1b, D8, H4-3, H4-3c, H4-5, H4-5b

### Tooltip

New (15 Dec). Tap the summary bar to see what’s spent: Ink background, white 13 text, radius 12, a small point at the end of the filled bar, under the bar. Tap again or anywhere to close. An extra for people who look for it; nothing important lives only here.
Used on: D1, D1t

### Skeleton loader

New (15 Dec). Only data loads in: titles, tabs, card titles, the nav and + are real from the first frame. Each placeholder has the shape of what replaces it (40 circles, 64/72 rows, the 34 amount, the 8 bar, calendar cells), in Fill (`--card-raised`: #EDEDF3, dark #2A2B35) with a slow sweep, none with reduced motion. Shown after 300 ms, replaced all at once; screen readers hear “Loading” once (`aria-busy`). Never on a form or sheet, never for an action (Save keeps its spinner). Rules R109–R111.
Used on: SL1, SL2, SL3

### List row

Two heights (15 Dec): 64 for a name and one line of detail, 72 when the row has a bar or a two-line detail; padding 10–12 top and bottom, counted inside the height. 40 icon circle in every list (48 only in a detail header, 28 only inside the small trip-money cards). Name 16/500 over detail 13 Ink 2, amount right 16/600. Green “left”, red “over”.

### Expense row and day header

One pattern for every list of expenses (15 Dec): Recent on Expenses, All expenses and the trip lists. Day header inside the card (13/600 Ink 2): “Today · Sun 13 Dec”, “Yesterday · Sat 12 Dec”, then dates, with the day’s total on the right. Row 64: icon, name over category, amount over how it was paid (Card, Cash NT$80).
Used on: B1, B1s, B5, H3-11, H3-11s, H3-11b

### Picker row and input

Picker: 52 tall everywhere (decided 15 Dec), white, Field border (#8A8C99), radius 12; label left with icon, value right with a chevron. Typed input: 44 tall everywhere, including the new-category name (was 48); same border; selected = brand border 1.5. Next to inputs, labels are a fixed 132 wide (124 at the old 15 px).

### Trip / At home tag

New (15 Dec). A 24-tall chip under an amount that says where an expense counts. Sky tint “🇹🇼 Trip” or Fill “At home”; tap to switch. Foreign money (NT$, ¥) shows “🇹🇼 NT$35” and can’t be switched, because it was spent abroad. The form’s Trip row (CT2) is the same choice.
Used on: CT13, CT12, CT2, H3-11s

### Progress bars

Default: periwinkle gradient on a soft track: 8 tall in summary cards everywhere (aligned 15 Dec), 6 in rows, 3 on calendar cells. Amber when spending fast, red when over. Two-tone bar shows “before → after”.

### Tips, banners and toasts

Amber tip: heads-up with one action. Info tip: brand tint, explains a default. Banner card: white card with a brand-soft border that links somewhere. Toast (changed 21 Dec, TS2, TS3, R131): Ink background (`--inverse`), radius 16, white text; a filled check that draws in (path `M4 12l5 5L20 6`); title 16/500, an optional second line 13; Undo in #A9B4FF with a 44 tap area; a thin line along the bottom showing the time left (4 s, 8 s with Undo; pressing pauses it). It springs in over 320 ms (`cubic-bezier(.34,1.3,.64,1)`, from 72 px below at scale .96) and sinks out in 180 ms; reduced motion fades. It sits 100 px from the bottom above the nav, 24 px when there is no nav. One at a time.

Choice boxes (C10s, FA1, FA2): a stacked pair of full-width radio boxes, radius 12, 12/14 padding; title 16/600, one line 13 under it. Selected: brand tint background, 1.5 brand border, both lines in brand ink; the line can carry a live preview ("Left to spend goes down: £2,356.98 → £2,256.98"). Unselected: white, 1 px Control border, the line in Ink 2. Reuse it for every "where is this money from / where does it go" question.

Slim summary bar (D8b): when D8's total card scrolls out of view, a one-line bar sits just above the sticky Start button ("£2,410.06 not in a category yet"), on a gradient that fades the list behind it. It updates as you type.

## DS4 · Navigation and screen patterns

How screens are framed and the seven screen types the app is made of.

### Bottom nav and + button

Three tabs: Expenses, Budget, Settings. Floating pill 278 wide, 64 tall, selected tab in brand tint. The + button sits to its right on every tab screen.

### Screen headers

Pushed screen: Back, centred title (17/600) with an optional date line (13, Ink 2), empty 44 on the right to keep it centred. Trip screens: flag + name, ⋯ menu, then Summary / Expenses tabs.

### Bottom sheet

Dims the screen (Ink at 45%). White, radius 24 on top, grab handle, title (20/600), content, then buttons. For quick edits that keep context: fix a row, pick a period, the + menu. Two shared sheets: the date picker (PK1) and the list picker (PK2).
Used on: PK1, PK2

### Screen patterns

Seven screen types cover the whole app. Build these as templates; every screen on the canvas is one of them with different data.

### The seven screen types (DS4)

| Type | Made of | Boards |
|---|---|---|
| Tab home | Page title, segmented control, summary card, list cards, nav + button. | B1, D1, F1, G1, I1 |
| Detail (template) | Back header, summary card, list of what’s inside. One layout fed with data. | D3, E7, F3, G2 |
| Add / edit form | Close, segmented Expense / Saving, hero amount, name, pills, picker rows, Save. | C2, CT2, CT2j, E8, H4-10 |
| Review and decide | Question card, then supporting cards. After: green line + toast; later: a quiet row. | D9, H4-2, H4-8, D13, D9d, F6b |
| Trip | Flag header, Summary / Expenses tabs, pot card, cash card, plan card. | H3-5, H2-1, H3-11, H4-2 |
| Voice | Say it → Claude reads it → check rows (each tagged Trip or At home) → back on Expenses with a saved toast. | C11, C12, C13, B1s, CT13, H3-11s |
| Empty state | Same frame as the full screen, one friendly line and one action. | A4, B11, D11, F7, H1-1 |

## DS6 · Near-duplicates, settled

| What | Was | Now |
|---|---|---|
| Icon circles | 40, 36, 28, 48 | 40 in every list; 48 only in a detail header; 28 only inside the small trip-money cards |
| Primary button | 52 and 48 | Two sizes on purpose: 52 = main action at the bottom of a screen; 48 = inside a card or an empty state |
| Inputs | 52 / 48 / 44 | Pickers 52; typed inputs 44 everywhere |
| List rows | 64–92 | Two heights: 64, and 72 when the row has a bar or two-line detail (padding inside the height, border-box) |
| Expense lists | Three patterns | One expense row (64) and one day header for B1, B1s, B5 and the trip lists |
| Small chips | 28/26/24/22/19 | 24 to read, 28 to tap; category pills 40 |
| Progress bars | 10 and 8 | Summary 8, rows 6, calendar 3 |
| Big amounts | 34 and 30 | 34 for every card amount |
| Card corners | 20/16/12 | Outer cards 20 with the card shadow (unless bordered) |
| Tip corners | 12 and 16 | 12 |
| Voice check total | Flat 16 card | The Summary card |

## Tokens: light and dark (DS1 + DS7)

Names on the left are the names in `src/design/tokens.css`. **Bold** = a value that changes from the code at b2901f9, or a token that's new. Every text pair passes 4.5:1 and every control border 3:1 in both themes (DS7 has the measured ratios).

| Token | Use | Light | Dark |
|---|---|---|---|
| `--bg` | Screen background (Canvas) | #F4F4F8 | **#101116** |
| `--card` | Cards, sheets, fields | #FFFFFF | **#1B1C23** |
| `--card-raised` | Fill: icon buttons, segmented track, chips | #EDEDF3 | **#2A2B35** |
| `--pill` | Selected option in a segmented control | #FFFFFF | **#1B1C23** |
| `--text` | Ink: headings, amounts | #1E1F2B | **#F1F1F6** |
| `--muted` | Ink 2: secondary text | #5D5F6B | **#A8AAB8** |
| **`--muted-2`** | Ink 3: placeholders, small captions, chevrons (was #9A9CA8 on the canvas, 2.7:1) | **#6E7080** | **#868898** |
| `--accent` | Brand fill: primary button, selected radio, today | #4A5BD9 | #4A5BD9 |
| `--accent-fg` | Brand as text, icons, links, focus | #4A5BD9 | **#97A3FF** |
| **`--accent-selected`** | Selected border (DS7): a picked box, pill or day, a focused field, a ticked box, the picked radio (Task 13) | **#4A5BD9** | **#7D89FF** |
| `--accent-tint` | Selected pill and box, info tip, icon circles | #EAECFB | **#252948** |
| `--accent-tint-ink` | Brand dark: text on brand tint, “See all” | #3D4FC7 | **#AEB7FF** |
| **`--accent-soft`** | Brand soft: calendar fills, banner-card border | **#B9C0F2** (fills) / **#C9CEF4** (banner border) | **#4E58A8** / **#3A4180** |
| **`--accent-banner-border`** | Banner card border (the second brand-soft value) | **#C9CEF4** | **#3A4180** |
| **`--sky-tint`** / **`--sky-ink`** | Trip tag and trip icon circles (ink darkened from #2F7FC0, 3.7:1, to pass 4.5:1) | **#E4F0FB** / **#1F6AA5** | **#18304A** / **#6FB2EE** |
| `--bar-from` / `--bar-to` | Progress bar and + gradient | #4A5BD9 → #8B7BEA | **#6E7CF0** → #8B7BEA |
| `--track` | Empty part of a bar | #E6E8F5 | **#2E3040** |
| `--border` | Divider between rows inside a card | #ECECF2 | **#25262E** |
| `--border-field` | Empty text fields, picker rows, checkboxes, the empty radio ring | **#8A8C99** (was #DEDFE7) | **#6B6D7D** |
| **`--border-control`** | Category pills and choice boxes (labelled, so lighter) | **#C9CBD6** | **#3E4050** |
| **`--border-line`** | Calendar day cells, card outlines | **#DEDFE7** | **#2E3040** |
| `--positive-fg` | Success: “£40.00 left”, ticks | #1C6B52 | **#5FD0A3** |
| `--positive-tint` | On-track chip, green tint | #E3F3EE | **#16352A** |
| `--danger-fg` | Danger: “£22.00 over”, Sign out | #C0262D | **#FF8A8E** |
| **`--danger-tint`** | Over-budget tip | **#FDECEC** | **#45191D** |
| `--warning-fg` | Amber ink: tips, “Action required” | **#8F5B00** | **#F0C060** |
| **`--warning-tint`** | Amber tip, Behind chip, Action required pill | **#FBF1DD** | **#3A2E15** |
| **`--inverse`** | Toast and tooltip background | **#1E1F2B** | **#2E3040** |
| `--toast-track` / `--toast-line` | The toast's time-left line: used up / left (TS2) | rgb(255 255 255 / 0.14) rgb(169 180 255 / 0.75) | rgb(255 255 255 / 0.14) rgb(169 180 255 / 0.75) |
| `--accent-inverse` | Undo / brand text on the inverse surface (the toast, R131, TS2) | #8B9BFF → **#A9B4FF** | #8B9BFF → **#A9B4FF** |
| **`--cat-tint-1` `--cat-tint-2` `--cat-tint-3` `--cat-tint-4` `--cat-tint-5` `--cat-tint-6` `--cat-tint-7` `--cat-tint-8`** | A category's icon circle, by series slot (DS7 "Category pairs"; the icon is `--chart-N`). 1 Transport, 2 Investment, 3 Health and fitness, 4 Shopping, 5 Eating out, 6 Grocery; 7 and 8 have no DS7 pair (Task 13) | **#E3EEF9 #EEEBFC #E1F2F4 #F7E6EF #FBF1DD #E6F2E8 #F9E8E3 #E8ECF2** | **#18304A #2E2850 #14363A #43202F #3A2E15 #16352A #40221A #252C38** |
| **`--chart-1` `--chart-2` `--chart-3` `--chart-4` `--chart-5` `--chart-6` `--chart-7` `--chart-8`** | A category's series colour, by slot: its icon on its tint, its bar, its donut slice, its swatch (1 Transport, 2 Investment, 3 Health and fitness, 4 Shopping, 5 Eating out, 6 Grocery, 7 rust, 8 slate). Dark 1–6 are DS7's dark inks (Task 13). Light 1–3 are DS7's light inks since 26 Dec (were #2F74B5 #7556D1 #2A7F86). People pick a colour; slot 7 stays orange (rust) | **#2F7FC0 #7A68E0 #2F8A9B #B0477A #C98A12 #3F8F4F #C4573A #5A6B85** | **#6FB2EE #AFA2FF #5CC3D3 #E487B5 #F0B24A #6CC47E #F08A6C #9AA8C2** |
| **`--split-1` `--split-2`** | A bar split into two parts of one whole: How you paid, card then cash. Two brand shades checked for colour blindness (26 Dec), 2 px apart, each part with a swatch and its amount beside the bar. Never the gradient | **#4A5BD9 #9AA4EE** | **#5361E3 #8A95EC** |
| **`--chart-ink`** | A mark on a series colour: the picked swatch's check (D4, Task 13) | **#FFFFFF** | **#101116** |
| `--scrim` | Behind sheets | rgb(30 31 43 / 0.45) | rgb(0 0 0 / 0.6) |

Category colours keep their hue in dark mode: a deep tint for the circle and a light ink for the icon (DS7 “Category pairs”). The app keys them by series slot (`--cat-tint-N` and `--chart-N`; dark `--chart-1` … `--chart-6` are the pair inks below, Task 13). Grocery #E6F2E8/#3F8F4F → #16352A/#6CC47E; Eating out #FBF1DD/#C98A12 → #3A2E15/#F0B24A; Transport #E3EEF9/#2F7FC0 → #18304A/#6FB2EE; Shopping #F7E6EF/#B0477A → #43202F/#E487B5; Health and fitness #E1F2F4/#2F8A9B → #14363A/#5CC3D3; Investment #EEEBFC/#7A68E0 → #2E2850/#AFA2FF.

Sizes (DS1–DS3): radius pill 999, card 20, sheet top 24, inner card 16, field / tip / picker 12, calendar cell 10. Screen padding 16, gap between cards 16, inside a card 12. Buttons 52 (bottom of screen) / 48 (in a card or empty state); icon buttons 44; + button 64; segmented 44 at the top of a screen, 40 inside a card; pills 40; chips 24 (read) / 28 (tap); pickers 52; typed inputs 44; rows 64 / 72; icon circles 40 (48 in a detail header, 28 in trip-money cards); bars 8 (summary) / 6 (rows) / 3 (calendar); card amount 34; titles 17/600; body 15; detail 13. Geist 400/500/600 only, tabular figures for money.
