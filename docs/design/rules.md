# Pocket: every rule we agreed (15 Dec 2026)

Every product, money, design, copy and process rule decided while redesigning Pocket on the canvas, in one place. The canvas has the same list on board **DS8 · Rules**. How screens connect and what triggers what is in `flows.md` (board **DS9**).

Each rule has an ID (R1, R2 …) so code comments, tests and PRs can point at it. Screen IDs (D1, C2, H4-8 …) are boards in `inventory.md`. Where a rule here and the older `docs/design-system-rules.md` disagree, this file wins. Anything in that older file that this one doesn't mention (layout checks, Suspense, the trip chart tests, en-GB / zh-TW strings) still stands.

---

## 1. Money

- **R1 · Pounds first.** Every expense is stored in pounds: the money that left your bank. Local currency (NT$, ¥) is only ever a detail, shown under the pounds in Ink 2. *(C13, CT13, H3-12, H3-13)*
- **R2 · Card vs cash.** A card expense uses the pounds the bank charged. A cash expense uses the rate from your cash withdrawal ("£1 = NT$40.85, the rate from your withdrawal"). *(H3-14, H3-12)*
- **R3 · Pence vs whole pounds.** Money that happened has pence (£6.40). Plans, targets and budgets are whole pounds (£2,000).
- **R4 · Daily amount (option 3, decided 15 Dec).** The budget card's "£X a day" is:
  `free to spend = left to spend − essentials still to buy − bills still due in want categories`, then `÷ days left (today included)`.
  - Essentials still to buy = what's left in each **need** category (Housing, Grocery, Transport in the example).
  - A need category holds back the **larger** of its money left and its bills still due, so a bill in a need category (rent in Housing) is never taken off twice.
  - Bills in **want** categories (Netflix, Spotify, gym) are taken off on top.
  - Below £0 shows £0.
  - Pinned numbers: D1, D1t, D2 = £189.86; D1b, D1c = £86.03; E4 = £201.04. *(D1, D1i)*
- **R5 · Need or want is the user's choice.** Every category is tagged need or want (the Need/Want switch on the category form, D4/D7). Changing it changes the daily amount straight away. The tag already exists in the code (`kind: "need" | "want"`).
- **R6 · "How it's worked out".** Tapping the "a day" line opens the D1i sheet. It shows: Left to spend, − Essentials still to buy (each need category listed), − Bills still due (count and date), = Free to spend, ÷ Days left, then the tip "Spend less today and tomorrow's amount goes up." *(D1i)*
- **R7 · Numbers agree everywhere.** The same figure is the same on every screen. Calendar totals = Analytics totals = Budget (£1,529.25 spent). Bills: "£122.98 in bills by 23 Dec" on both Expenses and Budget.
- **R8 · Setup puts aside £400 each payday.** This is the same £400 that D8, F1 and F6 split. *(A3b)*

## 2. Budgets and payday

- **R9 · A budget runs payday to payday** (24 Nov – 23 Dec in the example). Budget dates are set in Settings › Budget dates. *(I6)*
- **R10 · The budget card says one line.** Label, big amount (34), bar, then one tappable line: "£189.86 a day · 11 days left". There is no "spent of" line and no "Safe to spend". The bar shows how much is spent; tapping the bar shows the tooltip "£1,529.25 spent of £3,886.23". Nothing important lives only in the tooltip. *(D1, D1t)*
- **R11 · Bills row.** The card ends with "£122.98 in bills by 23 Dec · 5 payments ›", which opens Recurring payments (E1). It is the second way into Recurring. *(D1, E1)*
- **R12 · Over budget.** A category over its limit shows red "£X over", with an icon and a word, never colour alone. Move money opens Cover the overspend (D13). Red means money actually spent past a limit. When nothing is overspent but essentials and bills still due come to more than is left to spend, the status is amber "Tight" (a heads-up), not red (decided 16 Dec). *(D10, D13)*
  - **One category over, the budget not (decided 16 Dec, D1o, D2o, D13o).**
    - When one or more categories are over their limit but the budget as a whole is not, the status pill is amber with the alert icon: "1 category over" / "2 categories over". It is not "Spending fast".
    - The over category's row shows red "£X over" with the icon, a full red bar and "£spent of £limit".
    - There is no action row; the "in bills" row stays. Nothing has to be done, because Left to spend and "a day" already take it off.
    - Every category's ⋯ menu, over or not, reads Edit · Move money · Delete category. Move money opens Move money for that category (D13o). It's optional.
    - The review suggests a new limit (D9).
    - Red "Over budget" is for the whole budget only (D10).
  - **The pill shows one state.** A higher state (Over budget, Action required) wins over a lower one.
- **R13 · Category screens are one template.** D3 is one layout for every category, fed with data (the data list is the blue note under D3). E7 (recurring payment) and F3 (fund) work the same way. *(D3, E7, F3)*
- **R14 · Category list: 5, then expand in place.** A category shows 5 expenses, then "See all 9 expenses ⌄", which expands the same card (D3e). "Show less ⌃" folds it back. It doesn't open another screen, and the summary line doesn't repeat the count. *(D3, D3e)*
- **R15 · One category set everywhere.** The 7 from setup: Housing, Grocery, Eating out & Socialising, Transport, Subscription, Shopping, Health and fitness. Debts is added on top. Grooming & personal care and Miscellaneous are gone from Add expense.

## 3. Leftover money (one standard, decided 15 Dec)

This covers money left in a budget and money left in a trip's pot.

- **R16 · Ask with a Question card.** One card: amount, one line of context ("You spent £3,512.40 of £3,886.23"), a divider, the question as a title ("Where should the rest go?"), choice boxes, then the primary button and "Decide later", both inside the card. *(D9, D9s, H4-2, H4-8)*
- **R17 · The button matches the question's tense.**
  - A question about what to do gets an action button with the amount: "Carry over £373.83", "Split £373.83", "Move £158.20".
  - A question about what already happened gets "Confirm". *(H4-8)*
- **R18 · "Suggested" only when we recommend.** "Default" or "Suggested" appears only when we recommend a choice. It never appears on a question about what already happened ("What happened to it?": I still have it / I changed it back / I spent it). *(H4-8)*
- **R19 · Right after you choose.** A green line with a tick appears in the card, plus a toast with Undo. *(D9c, H4-3c)*
- **R20 · Coming back later.** A quiet row: the amount on the left in Ink 2, where it went on the right. *(D9r, H4-5b)*
- **R21 · Not decided yet.** An amber "Action required" pill shows on the banner card. On payday that card reads "Last budget ended · £373.83 left over", and Review (no arrow) opens D9. Only the most recent ended budget waits for a decision and counts in Left to spend; older budgets that were never reviewed are closed as they were and don't change today's figures (decided 16 Dec). *(D1b)*
- **R22 · No "Change" link.** Undo is the way back. After that, Move money. (The user can move money into a fund by hand.)
- **R23 · In a new budget the leftover shows once, in the plan.** D8 has a read-only row "Left over · From your last budget £373.83" under Savings. The new budget screen (D1c) shows nothing about it. *(D8, D1c)*

## 4. Trips

- **R24 · One trip, one pot.** Before the trip you save into it (Saving › Trips). During the trip you spend from it, and it leaves the savings total. After the trip, what's left gets a new home (H4-2). The pot is set up when you create the trip, so a fund is never "a trip". *(F1, H2-1, H3-5, H4-2)*
- **R25 · A trip's plan is all in.** The plan is flights + stay + spending money. Taiwan: £3,230 = £700 + £600 + £1,930. Costs paid before the trip are part of the trip, so every after-trip screen shows the total and the breakdown. *(H3-5, H4-1–H4-4, H4-10)*
- **R26 · Trip or at home, per expense.**
  - Foreign currency (NT$, ¥) was spent abroad, so it always goes to the trip. Its chip shows the amount and can't be switched.
  - Pounds on a trip's dates go to the trip by default, unless Claude knows it's an at-home thing (a bill like Spotify, or rent).
  - Tap "🇹🇼 Trip / At home" to switch. *(CT13, CT12, CT2, H3-11s)*
- **R27 · Adding at home (C row).** No Trip row and no Paid with. Everything is in pounds, paid by card unless you say cash. Paid from is "Spending money" or a fund. *(C2–C9)*
- **R28 · Adding on a trip (CT row).** This applies only between a trip's start and end dates. The Trip row shows with the trip picked; tap it for "Not in a trip" to log something at home. With the Trip row set, "Paid with" (Card/Cash) shows and Paid from becomes the trip's pot. *(CT1–CT6)*
- **R29 · Costs before a trip.** A coming trip's "Add expense" opens the form with Trip set to that trip and Paid from = its pot (flights, a hotel). *(H2-4 → CT2j)*
- **R30 · Trip banners.** While a trip runs, a banner sits on Expenses and on Budget: where you are, trip money left and what that means a day. Tap it to open the trip. It disappears the day after the trip ends. A trip is running low (H3-9, amber "Spending fast") when, from day 3, the average spent per day so far would use up the pot before the trip ends; it clears when the pace is back under the pot or money is added. "Used up" (H3-10) stays red (decided 16 Dec, RL1). *(H3-1, H3-2, H3-9, H3-10)*
- **R31 · + menu during a trip.** "Add manually" becomes "Add to Taiwan trip". *(H3-3)*
- **R32 · Flag from the name.** The flag is picked from the trip name (search matches countries and big cities: "Lisbon" → Portugal). Two or more countries, or no place in the name, give the plane, with no message. The flag can be changed any time. *(H1-4–H1-7)*
- **R33 · Trip spending chart.** The trip's length sets the bars: per day up to about 6 weeks, per week up to about 4 months (each bar is that week's average per day), per month after that. The scale stops at about 3× the average; a taller bar gets a break mark and its amount. Days with £0 get a stub. Refunds net into their day. Costs paid before the trip are not in the chart. The full rules are in `docs/design-system-rules.md` §3 (tested). *(H5-1–H5-6)*

## 5. Recurring payments

- **R34 · One screen, two ways in.** "See all" in Coming up on Expenses, and the bills row on Budget, both open E1. *(B1, D1 → E1)*
- **R35 · Upcoming and All.** Upcoming answers "what is coming". All is for adding, editing, pausing and ending, grouped by how often each payment repeats. Paused payments stay at the bottom instead of being deleted. *(E1, E2)*
- **R36 · Words.** Use exactly "Left to pay" and "Paid", with the period shown once nearby. Recurring payments count as bills.
- **R37 · Three ways to add one.**
  1. The + on E1/E2, or a suggestion or "Add a recurring payment" on E5, opens E8. A suggestion fills in the name and category.
  2. The Add form's Repeat row turns any expense into a recurring payment as you log it.
  3. The app spots a repeat and asks (E6).
- **R38 · The repeat question only answers the question.** The copy is "Is Netflix a monthly payment? You paid £10.99 on 20 Sep, 20 Oct and 20 Nov." The buttons are "Yes, add it" and "No", 48 tall.
  - Yes: the card goes and a toast "Netflix is now a recurring payment" appears, with Undo.
  - No: the card goes and a toast "Okay, we won't ask about Netflix again" appears, with Undo.
  - Neither opens the expense. *(E6, E6y, E6n)*
- **R38a · Payments added automatically (decided 17 Dec).** A recurring payment added on its due day is an ordinary expense. The person already said yes to it (R38), so it asks nothing.
  - **Expenses row:** the repeat icon as usual, and "Automatic" (13 px, #5D5F6B) under the amount, where the account line goes. No chip, no calendar dot, no banner.
  - **Its expense screen (B10 layout):** one grey line, centred under the amount, with the repeat icon: "Added automatically on its due day". There is no Confirm and no "Mark as checked". If the amount was different, the person edits it and saves. If the payment never went out, they delete it.
  - **The `unchecked` flag is never shown:** no "unchecked" badge, no check-icon button on the day list, no "Mark as checked" in the form, and none of its toasts. The database column stays as it is.
  - **Expenses header:** the spent total is a line of its own, so the "£X in bills by …" chip always sits under it, never beside it, for any amount and either language. *(B1, B1q, B10q)*
- **R39 · Empty states invite.** With nothing set up, Coming up stays on Expenses as an invitation (E3), and the Budget row invites you too (E4). Until bills exist, the daily amount can't hold money back for them. *(E3, E4, E5)*
- **R40 · A buy-now-pay-later payment links to its debt.** A Clearpay row says which debt it pays off and links to it. *(E1, G)*

## 6. Adding expenses

- **R41 · The + button means "add an expense".** It is always bottom right next to the nav. Its menu, from top to bottom: Import from a file, Add manually, Add by voice (as drawn on C1; confirmed 16 Dec). The overlay covers everything, including the nav and the +; tapping it closes the menu. *(C1)*
- **R42 · Form order.** Amount (hero), name, category pills, then detail rows right under Date, in this order: Trip (only on a trip's dates), Paid with (only when Trip is set), Paid from (always). Then Note + Repeat. There is no Account row and no Income tab: the tabs are Expense / Saving only. *(C2, CT2, B10)*
- **R43 · Category pills: two lines at most.** Order: suggestion first, then most used, then "More" last on line 2. *(C2, C7)*
- **R44 · Smart category.** A name used before picks its category. A known word ("Tesco") picks a category. No match picks nothing. *(C4–C6, CT4–CT6)*
- **R45 · Where Save goes.** At home: Expenses (B1). On a trip: the trip's Expenses tab (H3-11), so the new expense shows straight away. Before a trip: that trip's Expenses tab (H3-11b). Saving (C10): Set aside goes to Saving (F1).
- **R46 · Every date the app fills in can be changed,** one row at a time (C14) or all together ("Date for all", C13). *(C12–C14)*

## 7. Voice

- **R47 · The steps are Say it → Claude reads it → check rows → saved.** *(C11 → C12 → C13 → B1s; on a trip CT11 → CT12 → CT13 → H3-11s)*
- **R48 · You can say a day.** "Yesterday …" works, and the reading line shows what was picked up. *(C11, C12)*
- **R49 · Nothing understood** goes to C17, reached by an outcome, not a tap. *(C17)*
- **R50 · Saving lands on the real page.** There is no separate "Saved" screen.
  - At home: Expenses with the saved toast and the new rows in Recent. Undo goes back to the check screen.
  - On a trip: the trip's Expenses tab with a toast that says where each one went: "8 to your Taiwan trip · 1 to your budget". *(B1s, H3-11s)*
- **R51 · Trip voice check.** Pounds first, with the total and the cash line under it: "NT$785 cash = £19.23 · £103.18 cash left after". *(CT13)*

## 8. Saving and debts

- **R52 · The Saving tab** shows Funds and a Trips card. Taiwan shows "spending now" and Japan "saving". A trip being spent is shown apart from the saved total. *(F1, F2)*
- **R53 · Move money** splits by Amount or Percentage. The switch sits inside the split card it controls. *(F6, F6b, D9d)*
- **R54 · Set aside from a trip** opens the Saving form with that trip picked. *(H2-2, H2-3 → C10b)*
- **R55 · Debts** use the same list card as Categories and Funds. *(G1–G6)*

## 9. Settings

- **R56 · Appearance** offers System (follows the phone), Light and Dark, on the list picker. *(I1 → I8)*
- **R57 · Out of scope on purpose:** help articles, privacy policy, change email, download data (I3–I5), and Import's "choose another file" and See all (C16). They look tappable but have no screen.

## 10. Lists, cards and layout

- **R58 · Every list section is one card.** The title (17/600) and its action ("Add category", "Add fund") sit inside the card's top row. There are no uppercase group labels.
- **R59 · Two row heights.** 64 for a name and one line of detail; 72 when the row has a bar or two lines of detail. Padding is inside the height. The icon circle is 40 in every list, 48 only in a detail header, and 28 only in the small trip-money cards.
- **R60 · One expense row and one day header** for Recent, All expenses and the trip lists. The day header ("Today · Sun 13 Dec") sits inside the card with the day's total on the right.
- **R61 · Dividers go only between rows.** There is never one under the last row.
- **R62 · A total row shows only for two or more items.**
- **R63 · Preview lists** show 5 (Recent, a category) or 6 (a day), then expand in place, one level only.
- **R64 · Every list has an empty state** in the same frame: a centred icon, one short line and one action (a 48 button inside the card).
- **R65 · The add row in a list sits at the end of that list.**
- **R66 · Delete is in the edit screen,** never on list rows.
- **R67 · Seven screen types build every screen:** Tab home, Detail (template), Add/edit form, Review and decide, Trip, Voice, Empty state. Build these as templates. *(DS4)*

## 11. Components and controls

- **R68 · Buttons.** The primary button is 52 when it is the screen's main action at the bottom, and 48 inside a card or empty state. Use one primary per screen, and it says the action and the amount. Tonal (grey) is for the second choice. A text link (44 tall) is for "Decide later". A screen never has two buttons with the same name.
- **R69 · No arrow after an inline action** ("Review", "Decide"): the word is enough and the space goes to the content. *(D1b, H4-2)*
- **R70 · Action inside a tip** is a brand text link (14/600), not a pill.
- **R71 · Tips have no icon.** *(D10, H3-10)*
- **R72 · Chips.** 24 tall for chips you read (status, tags, "🇹🇼 Trip"); 28 for chips you tap ("£122.98 in bills by 23 Dec"); 40 for category pills.
- **R73 · Pickers and inputs.** Picker rows are 52 everywhere and typed inputs 44. Labels next to inputs are a fixed 124 wide. Every Date row opens the date picker (PK1) and every pick-one row opens the list picker (PK2). There are no browser date boxes.
- **R74 · Switch, radio and checkbox.** Switch 51×31 for on/off; its off track is the Field grey #8A8C99 (16 Dec). Radio 22: a filled brand ring when picked, a 2px #8A8C99 ring when empty. Checkbox 24 (radius 6) for picking many; empty, it has the 2px #8A8C99 edge (16 Dec).
- **R75 · Segmented control.** 44 at the top of a screen and 40 inside a card. It sits next to what it changes.
- **R76 · Bottom sheets.** Radius 24 on the top corners, a grab handle, title 20/600, and the screen behind dimmed. Anything longer than one sentence opens in a sheet. Done at the top right is a text action (15/600, brand) with a 44 × 64 tap area. The icon picker offers every category icon the app has (45).
- **R77 · Toast.** Ink background, radius 16, at the bottom just above the nav (24 from the bottom without a nav). Undo is in brand.
- **R78 · Tooltip.** Ink background, white 13 text, radius 12, with a point at the end of the filled bar. Tap again or anywhere to close.
- **R79 · Headers.** A pushed screen has a round Back, the title centred (17/600), and an optional ⋯ on the right. Options live in the ⋯ sheet, never in a row of Edit/Delete buttons. Rows in a ⋯ menu are 44 tall (D2; confirmed 16 Dec). Forms use ✕ on the left.
- **R80 · Bottom nav.** Three tabs (Expenses, Budget, Settings, with a gear icon for Settings) in a floating pill, with the + to its right on every tab screen. Focused screens (forms) hide the nav so nothing covers Save. The selected tab’s icon is filled (Expenses fills only the pie slice; the others stay outlined). Changing tab: the tint pill slides across (0.28 s, ease-out), the filled icon pops in (to 115% and settles, 0.32 s), and a tab shrinks to 96% while pressed; none of it with reduced motion (MX7, decided 16 Dec).
- **R81 · Icons** come from Lucide only.

## 12. Look: colour, type, shape

- **R82 · Tokens only.** Colours, sizes, radii and shadows come from the tokens (`design-system.md` has the light/dark table). There are no hex or px values in components.
- **R83 · Geist only,** weights 400/500/600 (no 700). Money uses tabular figures. Page titles 22, card titles 17/600, body 15, detail 13. Every card amount is 34.
- **R84 · Shape.** Pills and buttons 999. Cards 20 (with the card shadow unless bordered). Sheets 24. Inner cards 16. Fields, tips and pickers 12. Calendar cells 10. Screen padding 16, gap between cards 16, inside a card 12.
- **R85 · Borders by need (option D).**
  - Strong #8A8C99 only on empty fields, pickers, checkboxes and the empty radio ring (3.3:1).
  - Pills and choice boxes #C9CBD6, because their words identify them.
  - Calendar days and card outlines #DEDFE7.
  - Row dividers #ECECF2.
- **R86 · Bars.** 8 tall in summary cards, 6 in rows, 3 on calendar cells. Periwinkle gradient; amber when spending fast; red when over.
- **R87 · Status colour.** Green means on track or left, amber a heads-up, red over. Status is never colour alone: always an icon and a word too.
- **R88 · Category colours.** Every category has a tint for its icon circle and an ink for the icon. The same pair is used everywhere, worked out once and passed to every screen.

## 13. Dark mode and accessibility

- **R89 · Every text pair is at least 4.5:1, and every border of a control is at least 3:1,** in both themes. Ink 3 is #6E7080 in light (was #9A9CA8).
- **R90 · Dark mode is a second set of the same tokens (DS7).**
  - Brand stays #4A5BD9 as a fill and is #97A3FF as text.
  - Dividers are soft (#25262E).
  - The toast and tooltip surface is #2E3040.
  - Category colours keep their hue: a deep tint and a light ink.
  - Colours are swapped by role, never picked per screen.
- **R91 · Check both themes** for every screen you change.
- **R92 · Tap targets are at least 44×44.**
- **R93 · Charts and the ring** carry a text summary for screen readers.

## 14. Words

- **R94 · Plain words, short, the same word for the same thing everywhere.** No unexplained terms ("Needs left", formulas on screen). Every string runs through the UX copy check.
- **R95 · A concrete date beats a phrase.** "By 23 Dec", not "before payday".
- **R96 · Dates.** "Today, 13 Dec", "Sat 12 Dec", ranges "24 Nov – 23 Dec" and "4–18 Apr".
- **R97 · Category names in full** ("Eating out & Socialising", "Health and fitness"). The short form is used only inside a sentence.
- **R98 · Explanations** are one sentence plus at most one line of the user's own numbers.
- **R99 · Titles are short and digestible.** Use a 17 title in a card, not a big headline ("Last budget ended", "What happened to it?").
- **R100 · Every string exists in en-GB and zh-TW.**

## 15. How we work (process)

- **R101 · Reuse before you build.** Look at how similar screens are built and reuse their parts. A new component only when there is no other choice; everything converges into one design system.
- **R102 · Build one-to-one from the board.** Never use "the closest existing component". New components go in `src/components/ds/`; the old ones are deleted when replaced, so there are no parallel versions.
- **R103 · Prove it side by side.** Screenshot at phone width next to the board before calling a screen done.
- **R104 · Design notes are not UI.** Yellow "DESIGN NOTE" boxes, board titles and sticky notes are never built.
- **R105 · Show explorations before deciding,** and show before/after side by side.
- **R106 · Flag every change** and log it on DS5 (and `changes-2026-12-15.md`).
- **R107 · When an option is chosen, every board that shows the old direction changes in the same pass.** Losing options are labelled "not chosen, kept to compare" or removed.
- **R108 · Keep everything on a redesigned screen** unless removing it was agreed.

## 16. Loading (decided 15 Dec, evening)

- **R109 · Skeletons show only data loading.** Titles, tabs, card titles, the nav and + are real from the first frame; each placeholder has the exact shape of what replaces it (40 circles, 64/72 rows, the 34 amount, the 8 bar, calendar cells). *(SL1, SL2, SL3, DS3)*
- **R110 · How skeletons behave.** Fill colour (#EDEDF3, dark #2A2B35) with a slow sweep, none with reduced motion. Shown only after 300 ms; replaced all at once. Screen readers hear "Loading" once (`aria-busy`). *(DS3)*
- **R111 · Where skeletons never go.** Not on a form or a sheet the user opened to type into, and never for an action: Save keeps the button's own spinner.

## 17. Starts short (decided 17 Dec)

- **R112 · Starts short.** This applies when a budget starts with an overspend carried from the last one (the "take it off the next budget" choice).
  - **The pill:** "Starts £X short", amber, with the alert icon, no arrow and no animation.
    - It shows on the budget's own days 1–2, not the calendar's. From day 3 the normal status takes over (the same rule as R30).
    - A higher state wins while it applies. If a category goes over on day 2, the pill reads "1 category over". If the carry is larger than the whole plan, it is "Over budget" (red) from day 1.
  - **The amount:** an amber "−£X ⓘ" sits beside Left to spend, with a 44 px tap target. It shows on the first visit to that budget only.
  - **The sheet:** the pill and the ⓘ both open a sheet laid out like D1i: title, one line, three rows, tip and Done. It is information only, with nothing to decide. *(ST1c final state, ST1d first open, ST1e sheet, MX8 option F)*
- **R113 · The starts-short roll (first open of that budget only).**
  - **Once:** "once" means once per budget per account. It never replays on another device or after a reload, so it is stored with the budget.
  - **The roll:**
    - Only the digits of Left to spend that change roll down, from the planned amount to the real one: 0.5 s each, cubic-bezier(.2,.8,.2,1), 60 ms stagger from left to right, starting after 0.3 s.
    - Meanwhile the number turns amber (#8F5B00), then fades back to ink once the roll lands (0.5 s).
  - **Digits and layout:**
    - Digits line up from the right, by place value. When the amount gets shorter or longer (£1,020.00 → £980.00), the extra digit and comma fade out or in. Nothing else slides sideways.
    - There is one per-digit layout with tabular figures before, during and after the roll, never a swap to plain text at the end, so nothing shifts.
  - **Screen readers** get the real amount as text, plus "£X less, because the last budget went over".
  - **After the roll:** when it lands, "−£X ⓘ" slides 8 px in from the left and fades in: 0.45 s, the same curve, 0.12 s delay. "a day", the pill and everything else stay still.
  - **Reduced motion:** the final state shows at once.
  - **Currencies:** it works for every home currency, including NT$ amounts. *(ST1d, MX8 F)*

