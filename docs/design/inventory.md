# Screen inventory (15 Dec 2026)

Every board on the design canvas, in flow order. Generated from the canvas files; the board images are in `docs/design/boards/<ID>.png` (390 px wide, Geist font, as the canvas renders them).

- **Kind:** `NEW` = no screen for it yet; `redesigned` = the screen exists but must be rebuilt to match; `reference` = design system or dark-mode reference; `do-not-build` = exploration, not chosen, or the canvas index.
- **Route** was walked against `src/app` in Task 2 of the redesign plan (15 Dec). "— new route" marks a route that does not exist yet; those boards are in `e2e/audit/gaps.json` until their flow task builds them.
- **Taps** are the board’s links: tapping that text opens that board. Build the same navigation.
- **Design note** text explains behaviour; it is never built as UI (rule 1 in `docs/design-system-rules.md`).
- **Canvas notes** are what changed and why (green = changed on 15 Dec, purple = new screen, blue = rule, yellow = was an open question).


## THE WHOLE APP: ONE FLOW. Every agreed screen in order, linked so you can tap through. Amber "Missing" boards need a design; blue notes say what a copied board still needs. "EMPTY STATE" marks a screen with nothing in it yet; amber ones still need a design. Purple notes mark screens that were missing and are now designed; green notes mark what changed on existing screens.

### Moments · do-not-build
- Board: `docs/design/boards/Moments.png`
- Title: ★ JUMP TO A MOMENT · start any date- or event-based screen from here
- Route: — canvas index, do not build
- Taps: “Foundations: colour, type, money rules DS1” → DS1; “Actions and controls DS2” → DS2; “Cards, rows and feedback DS3” → DS3; “Navigation and screen patterns DS4” → DS4; “Change log, 15 Dec DS5” → DS5; “To align: near-duplicates DS6” → DS6; “Rules we agreed DS8” → DS8; “Flows and triggers DS9” → DS9; “Sign in A1” → A1; “Expenses home, 13 Dec B1” → B1; “Budget D1” → D1; “Taiwan trip, day 10 of 43 H3-5” → H3-5; “Add at home C2” → C2; “Add by voice at home C11” → C11; “Voice: nothing understood C17” → C17; “Saved by voice at home B1s” → B1s; “Import from a file C16” → C16; “Add on a trip CT1” → CT1; “Add by voice on a trip CT11” → CT11; “Saved by voice on a trip H3-11s” → H3-11s; “Japan cost before the trip CT2j” → CT2j; “Payday: the budget ended D1b” → D1b; “Budget review D9” → D9; “Split what’s left D9s” → D9s; “Review: just carried over D9c” → D9c; “Review: coming back later D9r” → D9r; “Budget: bar tapped D1t” → D1t; “New budget after the review D1c” → D1c; “Over budget D10” → D10; “Cover the overspend D13” → D13; “First spend abroad: make a trip? H3-4” → H3-4; “Trip banner on Expenses H3-1” → H3-1; “Trip banner on Budget H3-2” → H3-2; “+ menu during a trip H3-3” → H3-3; “First day, nothing spent H3-19” → H3-19; “Add cash spent in NT$ H3-12” → H3-12; “Running low H3-9” → H3-9; “Trip money used up H3-10” → H3-10; “Japan coming up, saving behind H2-3” → H2-3; “Ended, no budget H4-1” → H4-1; “Ended with money left H4-2” → H4-2; “Money moved H4-3” → H4-3; “Ended over budget H4-4” → H4-4; “Leftover cash H4-8” → H4-8; “Trip: cash kept H4-3c” → H4-3c; “Taiwan: coming back later H4-5b” → H4-5b; “Brand new budget A4” → A4; “Analytics: nothing spent B11” → B11; “See all: no expenses B12” → B12; “Spending: no categories D11” → D11; “A category with nothing spent D12” → D12; “Recurring: nothing set up E4” → E4; “No funds yet F7” → F7; “No debts yet G6” → G6; “No trips yet H1-1” → H1-1; “No past trips yet H4-9” → H4-9; “Analytics (chosen layout) B7a” → B7a; “Analytics (not chosen, to compare) B7b” → B7b; “Tap a slice B8” → B8; “Tap the period B9” → B9; “Long trip: one bar per week H5-1” → H5-1; “Tap a week H5-2” → H5-2; “During a long trip H5-3” → H5-3; “Very long trip: one bar per month H5-4” → H5-4; “Short trip H5-5” → H5-5; “A huge day, empty days, a refund H5-6” → H5-6; “Calendar grid edge cases B4” → B4; “Number pad open C3” → C3; “Smart category: a name used before C4” → C4; “Smart category: a known word C5” → C5; “Smart category: no match C6” → C6; “Smart category on a trip: name used before CT4” → CT4; “Smart category on a trip: known word CT5” → CT5; “Smart category on a trip: no match CT6” → CT6; “More categories C7” → C7; “Repeat C8” → C8; “After Add another C9” → C9; “New category: icon picked D5” → D5; “New category: change the icon D6” → D6; “Two more ways into Recurring E6” → E6; “Move money by amount F6b” → F6b; “Trip flag: searching H1-5” → H1-5; “Trip flag: no match H1-6” → H1-6; “Trip flag: several countries H1-7” → H1-7; “A trip with no budget, just tracking H3-5n” → H3-5n


## A · Getting started (a new user)

### A1 · NEW
- Board: `docs/design/boards/A1.png`
- Title: A1 · ★ NEW SCREEN · Sign in
- Route: /login
- Taps: “Continue with Google” → A2
- Canvas note: ★ NEW SCREEN: was missing, now designed

### A2 · NEW
- Board: `docs/design/boards/A2.png`
- Title: A2 · ★ NEW SCREEN · Set up: payday and income
- Route: /onboarding (step 1)
- Taps: “Next payday Thu 24 Dec” → PK1; “Continue” → A3
- Canvas note: ✓ Audit fix: field corners 12px.
- Canvas note: ★ NEW SCREEN: was missing, now designed

### A3 · NEW
- Board: `docs/design/boards/A3.png`
- Title: A3 · ★ NEW SCREEN · Set up: categories
- Route: /onboarding (step 2)
- Taps: “Add your own” → D4; “Continue” → A3b
- Canvas note: ✓ Audit fix: "Health and fitness".
- Canvas note: ★ NEW SCREEN: was missing, now designed

### A3b · NEW
- Board: `docs/design/boards/A3b.png`
- Title: A3b · ★ NEW SCREEN · Set up: savings fund (optional)
- Route: /onboarding (step 3)
- Taps: “Start budgeting” → A4; “Skip for now” → A4
- Canvas note: ✓ Audit fix: field corners 12px; fund named "Emergency savings".
- Canvas note: ✦ Changed (15 Dec): puts aside £400 each payday (was £100), matching every later screen.
- Canvas note: ★ NEW SCREEN: was missing, now designed

### A4 · redesigned
- Board: `docs/design/boards/A4.png`
- Title: A4 · EMPTY STATE · First day of a new budget: empty Expenses  (copy of CalE2)
- Route: /expenses (budget starts today, nothing spent; a new user is sent to /onboarding)
- Taps: “Trips” → H1-2; “Add expense” → C1; “Add a recurring payment” → E5; “Budget” → D1; “Settings” → I1
- Canvas note: ✓ Audit fix: bottom nav added; frame made taller so the nav covers nothing; empty-state button is the in-card pill; "Add expense".


## B · Expenses (home tab, while the Taiwan trip runs: spending at home)

### B1 · redesigned
- Board: `docs/design/boards/B1.png`
- Title: B1 · Expenses home: labelled Trips button, amount grid, Coming up  (copy of Rec1a)
- Route: /expenses
- Taps: “Trips” → H1-2; “Analytics” → B7; “24 Nov – 23 Dec” → B6; “24 £42” → B2; “25 £12” → B2; “26” → B13; “27 £86” → B2; “28 £23” → B2; “29” → B13; “30 £16” → B2; “1 Dec £950” → B2; “2 £31” → B2; “3” → B13; “4 £65” → B2; “5 £32” → B2; “6 £128” → B2; “7 £18” → B2; “8 £10” → B2; “9 £54” → B2; “10 £12” → B2; “11” → B13; “12 £42” → B2; “14” → B3; “15 £12” → B3; “16” → B3; “17” → B3; “18 £35” → B3; “19” → B3; “20 £11” → B3; “21” → B3; “22 £25” → B3; “23 £40” → B3; “See all” → B5; “Pret A Manger Eating out & Socialising £6.40 Card” → B10; “Sainsbury's Grocery £41.80 Card” → B10; “Waitrose Grocery £12.50 Card” → B10; “Uniqlo Shopping £54.30 Card” → B10; “Costa Coffee Eating out & Socialising £9.60 Card” → B10; “TfL Transport £18.00 Card” → B10; “See all” → E1; “Spotify Due Tue 15 Dec £11.99” → E7; “Gym Due Fri 18 Dec £35.00” → E7; “Netflix Due Sun 20 Dec £10.99” → E7; “Phone Due Tue 22 Dec £25.00” → E7; “Clearpay · Zara Due Wed 23 Dec £40.00” → E7; “Budget” → D1; “Settings” → I1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Decided: the header loses its unlabelled recurring icon. The way in is See all in the Coming up header, the same pattern as other sections. The total left to pay sits under the title, so the list has no summary row repeating it.
- Canvas note: ✓ Audit fix: bottom nav added; Eating out icon and bar amber, Grocery green; "Eating out & Socialising" in full; date moved under the amount in Recent.
- Canvas note: B1 · Combined here: Rec1a (calendar, Coming up) with the header from T1a (one labelled Trips button).

### B2 · redesigned
- Board: `docs/design/boards/B2.png`
- Title: B2 · Tap a past day: that day's expenses  (copy of CalD3)
- Route: /expenses (past day selected)
- Taps: “Trips” → H1-2; “Show recent” → B1; “Add expense on Sun 6 Dec” → C2; “Budget” → D1; “Settings” → I1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Tap a day and the list below switches to it. Tap it again, or Show recent, to go back. Tap another day to switch straight to it.
- Canvas note: ✓ Audit fix: bottom nav added; frame made taller so the nav covers nothing; Eating out icon and bar amber, Grocery green; "Eating out & Socialising" in full; cinema filed under Eating out & Socialising (was "Fun").
- Canvas note: ✦ Changed (15 Dec, leftover standard): bills chip reads “£122.98 in bills by 23 Dec” (also B1s, B2, B3, B4, B13).
- Canvas note: ✓ Done: B2 uses B1's labelled Trips button.

### B3 · redesigned
- Board: `docs/design/boards/B3.png`
- Title: B3 · Tap a day ahead: what is due  (copy of CalD2)
- Route: /expenses (future day selected)
- Taps: “Trips” → H1-2; “Add it now” → B1; “Skip this month” → B1; “Budget” → D1; “Settings” → I1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Tapping a day ahead shows what is due. "Add it now" logs it today if you paid early; "Skip this month" frees the money, which is where the freed-money idea from the backlog would plug in.
- Canvas note: ✓ Audit fix: bottom nav added; frame made taller so the nav covers nothing.
- Canvas note: ✓ Done: B3 uses B1's labelled Trips button.

### B4 · redesigned
- Board: `docs/design/boards/B4.png`
- Title: B4 · Edge cases on the grid  (copy of CalE1)
- Route: /expenses (calendar edge cases)
- Taps: “Trips” → H1-2; “Budget” → D1; “Settings” → I1
- Canvas note: ✓ Audit fix: bottom nav added; frame made taller so the nav covers nothing; labelled Trips button in the header; 9 December is a Wednesday.

### B5 · redesigned
- Board: `docs/design/boards/B5.png`
- Title: B5 · See all: every expense, grouped by day  (copy of AllExpenses)
- Route: /expenses/all
- Taps: “{{e.name}} {{e.sub}} {{e.amt}} Card” → C2; “Budget” → D1; “Settings” → I1; “Add manually” → C2; “Add by voice” → C11
- Canvas note: ✓ Audit fix: bottom nav now matches every screen (gear icon for Settings); standard back button and centred title; today is Sun 13 Dec; expenses match the calendar.
- Canvas note: ✦ Updated: new colours, and the selected filter chip uses the new tint.

### B6 · redesigned
- Board: `docs/design/boards/B6.png`
- Title: B6 · Tap the period: month or budget  (copy of ExpensesSheet)
- Route: /expenses (period sheet)
- Taps: “Trips” → H1-2; “Budget” → D1; “Settings” → I1
- Canvas note: ✓ Audit fix: bottom nav now matches every screen (gear icon for Settings).
- Canvas note: ✦ Updated: new colours, and the screen behind the sheet is the new calendar.

### B7 · redesigned
- Board: `docs/design/boards/B7.png`
- Title: B7 · Analytics tab (built from the chosen B7a)
- Route: /expenses (Analytics tab)
- Taps: “Trips” → H1-2; “Budget” → D1; “Settings” → I1
- Canvas note: ✓ Audit fix: bottom nav now matches every screen (gear icon for Settings); totals £1,529.25 like the calendar; categories match Budget; needs and wants updated.
- Canvas note: ✦ Updated to the chosen B7a layout: the period picker sits in the chart card, and needs and wants get their own card below the categories.

### B8 · redesigned
- Board: `docs/design/boards/B8.png`
- Title: B8 · Tap a slice: it focuses (B7a layout)
- Route: /expenses (Analytics, slice focused)
- Taps: “Trips” → H1-2; “Budget” → D1; “Settings” → I1
- Canvas note: ✓ Audit fix: bottom nav now matches every screen (gear icon for Settings); totals £1,529.25 like the calendar; categories match Budget; needs and wants updated.
- Canvas note: ✦ Updated to the chosen B7a layout: the period picker sits in the chart card, and needs and wants get their own card below the categories.

### B9 · redesigned
- Board: `docs/design/boards/B9.png`
- Title: B9 · Analytics: tap the period (B7a layout)
- Route: /expenses (Analytics, period sheet)
- Taps: “Trips” → H1-2; “Budget” → D1; “Settings” → I1
- Canvas note: ✓ Audit fix: bottom nav now matches every screen (gear icon for Settings); totals £1,529.25 like the calendar; categories match Budget.
- Canvas note: ✦ Updated to the chosen B7a layout: the period picker sits in the chart card, and needs and wants get their own card below the categories.

### B10 · NEW
- Board: `docs/design/boards/B10.png`
- Title: B10 · ★ NEW SCREEN · Tap an expense: view and edit it
- Route: /expenses/[id]
- Taps: “Date Thu 10 Dec” → PK1; “Paid from Spending money” → PK2; “Delete” → B1; “Save” → B1
- Canvas note: ✓ Audit fix: field corners 12px.
- Canvas note: ★ NEW SCREEN: was missing, now designed ✦ Updated: "Paid from" (and Trip, Paid with on trips) sit under Date, styled like Date. Account removed.

### B11 · NEW
- Board: `docs/design/boards/B11.png`
- Title: B11 · ★ NEW SCREEN · EMPTY STATE · Analytics: nothing spent yet
- Route: /expenses (Analytics, empty)
- Taps: “Trips” → H1-2; “Calendar” → B1; “24 Nov – 23 Dec” → B6; “Add expense” → C2; “Budget” → D1; “Settings” → I1
- Canvas note: ✓ Audit fix: bottom nav now matches every screen (gear icon for Settings).
- Canvas note: ★ NEW SCREEN: was missing, now designed

### B12 · NEW
- Board: `docs/design/boards/B12.png`
- Title: B12 · ★ NEW SCREEN · EMPTY STATE · See all: no expenses yet
- Route: /expenses/all (empty)
- Taps: “December 2026” → B6; “Add expense” → C2
- Canvas note: ✓ Audit fix: standard back button and centred title.
- Canvas note: ★ NEW SCREEN: was missing, now designed

### B13 · NEW
- Board: `docs/design/boards/B13.png`
- Title: B13 · ★ NEW SCREEN · EMPTY STATE · A past day with nothing spent
- Route: /expenses (empty past day)
- Taps: “Trips” → H1-2; “Show recent” → B1; “Add expense on Thu 3 Dec” → C2; “Budget” → D1; “Settings” → I1
- Canvas note: ✓ Audit fix: bottom nav added.
- Canvas note: ★ NEW SCREEN: was missing, now designed

### B7a · redesigned
- Board: `docs/design/boards/B7a.png`
- Title: B7a · ✓ CHOSEN · Analytics tab: needs and wants as its own section
- Route: /expenses (Analytics tab)
- Taps: “Trips” → H1-2; “Budget” → D1; “Settings” → I1
- Canvas note: ✓ Audit fix: bottom nav now matches every screen (gear icon for Settings); totals £1,529.25 like the calendar; categories match Budget; needs and wants updated.
- Canvas note: ✓ Chosen (14 Dec): this is the Analytics tab. Needs and wants gets its own card below the categories, measured against your income with the 50/30/20 guide.

### B7b · do-not-build
- Board: `docs/design/boards/B7b.png`
- Title: B7b · NOT CHOSEN · kept to compare: Analytics without needs and wants
- Route: — not chosen, do not build
- Taps: “Trips” → H1-2; “Budget” → D1; “Settings” → I1; “Add manually” → C2; “Add by voice” → C11
- Canvas note: ✓ Audit fix: bottom nav now matches every screen (gear icon for Settings); totals £1,529.25 like the calendar; categories match Budget.
- Canvas note: Not chosen. Kept to compare: no needs and wants, so the ring and category list carry the screen.


## C · Add (the + button): at home

### C1 · redesigned
- Board: `docs/design/boards/C1.png`
- Title: C1 · + menu: Add manually, Add by voice  (copy of MenuOpen)
- Route: + menu (Nav)
- Taps: “Trips” → H1-2; “Budget” → D1; “Settings” → I1; “Import from a file” → C16; “Add manually” → C2; “Add by voice” → C11
- Canvas note: ✓ Done: Import from a file is in this menu and opens C16.
- Canvas note: ✦ Updated: + menu rebuilt in the new style (Import from a file, Add by voice, Add manually) over the new calendar. ✓ Audit fix: nav matches the rest; the open + button sits above the scrim.

### C2 · redesigned
- Board: `docs/design/boards/C2.png`
- Title: C2 · Add manually: expense  (copy of AddForm)
- Route: /expenses/new
- Taps: “Date Today, 13 Dec” → PK1; “{{o.label}} {{o.value}}” → PK2; “{{saveLabel}}” → B1
- Canvas note: ✓ Audit fix: Saving tab opens Saving, not the parked Income.
- Canvas note: ✓ Done: Income tab removed; Expense and Saving only, as on C10.
- Canvas note: ✦ Changed (15 Dec): Trip row under Date: 🇹🇼 Taiwan on trip dates; tap for “Not in a trip” for something at home. Grooming & personal care and Miscellaneous removed from More.
- Canvas note: ✦ Changed (15 Dec): with the Trip row set, shows Paid with (Card) and Paid from (Taiwan trip). Taller (900).
- Canvas note: ✦ Updated: Income tab removed (parked). ✦ Updated: "Paid from" (and Trip, Paid with on trips) sit under Date, styled like Date. Account removed.

### C3 · redesigned
- Board: `docs/design/boards/C3.png`
- Title: C3 · Tap the amount: phone number pad  (copy of AddTyping)
- Route: /expenses/new (amount focused)
- Taps: “Date Today, 13 Dec” → PK1; “{{o.label}} {{o.value}}” → PK2; “{{saveLabel}}” → B1
- Canvas note: ✓ Audit fix: Saving tab opens Saving, not the parked Income.
- Canvas note: ✓ Done: Income tab removed.
- Canvas note: ✦ Changed (15 Dec): Trip row under Date: 🇹🇼 Taiwan on trip dates; tap for “Not in a trip” for something at home. Grooming & personal care and Miscellaneous removed from More.
- Canvas note: ✦ Updated: Income tab removed (parked). ✦ Updated: "Paid from" (and Trip, Paid with on trips) sit under Date, styled like Date. Account removed.

### C4 · redesigned
- Board: `docs/design/boards/C4.png`
- Title: C4 · A name used before: its category picked  (copy of SmartCat)
- Route: /expenses/new (known name)
- Taps: “Saving” → C10; “Date Today, 13 Dec” → PK1; “Paid from {{paidFrom}}” → PK2; “Save” → B1
- Canvas note: ✦ Changed (15 Dec): Trip row under Date: 🇹🇼 Taiwan on trip dates; tap for “Not in a trip” for something at home.
- Canvas note: ✦ Changed (15 Dec): Paid from becomes “Taiwan trip” while the Trip row is set.
- Canvas note: ✦ Updated: "Paid from" (and Trip, Paid with on trips) sit under Date, styled like Date. Account removed.

### C5 · redesigned
- Board: `docs/design/boards/C5.png`
- Title: C5 · A known word: matched to a category  (copy of SmartCatKeyword)
- Route: /expenses/new (keyword match)
- Taps: “Saving” → C10; “Date Today, 13 Dec” → PK1; “Paid from {{paidFrom}}” → PK2; “Save” → B1
- Canvas note: ✦ Changed (15 Dec): Trip row under Date: 🇹🇼 Taiwan on trip dates; tap for “Not in a trip” for something at home.
- Canvas note: ✦ Updated: "Paid from" (and Trip, Paid with on trips) sit under Date, styled like Date. Account removed.

### C6 · redesigned
- Board: `docs/design/boards/C6.png`
- Title: C6 · No match: most-used first  (copy of SmartCatNone)
- Route: /expenses/new (no match)
- Taps: “Saving” → C10; “Date Today, 13 Dec” → PK1; “Paid from {{paidFrom}}” → PK2; “Save” → B1
- Canvas note: ✦ Changed (15 Dec): Trip row under Date: 🇹🇼 Taiwan on trip dates; tap for “Not in a trip” for something at home.
- Canvas note: ✦ Updated: "Paid from" (and Trip, Paid with on trips) sit under Date, styled like Date. Account removed.

### C7 · redesigned
- Board: `docs/design/boards/C7.png`
- Title: C7 · More categories  (copy of AddMore)
- Route: /expenses/new (More categories sheet)
- Taps: “Date Today, 13 Dec” → PK1; “{{o.label}} {{o.value}}” → PK2; “{{saveLabel}}” → B1
- Canvas note: ✓ Audit fix: Saving tab opens Saving, not the parked Income.
- Canvas note: ✦ Changed (15 Dec): Grooming & personal care and Miscellaneous removed; Trip row added.
- Canvas note: ✦ Updated: Income tab removed (parked). ✦ Updated: "Paid from" (and Trip, Paid with on trips) sit under Date, styled like Date. Account removed.

### C8 · redesigned
- Board: `docs/design/boards/C8.png`
- Title: C8 · Repeat  (copy of AddRepeat)
- Route: /expenses/new (Repeat)
- Taps: “Date Today, 13 Dec” → PK1; “{{o.label}} {{o.value}}” → PK2; “{{saveLabel}}” → B1
- Canvas note: ✓ Audit fix: Saving tab opens Saving, not the parked Income.
- Canvas note: ✦ Changed (15 Dec): Trip row under Date: 🇹🇼 Taiwan on trip dates; tap for “Not in a trip” for something at home. Grooming & personal care and Miscellaneous removed from More.
- Canvas note: ✦ Updated: Income tab removed (parked). ✦ Updated: "Paid from" (and Trip, Paid with on trips) sit under Date, styled like Date. Account removed.

### C9 · redesigned
- Board: `docs/design/boards/C9.png`
- Title: C9 · After Add another  (copy of AddAnother)
- Route: /expenses/new (after Add another)
- Taps: “Date Today, 13 Dec” → PK1; “{{o.label}} {{o.value}}” → PK2; “{{saveLabel}}” → B1
- Canvas note: ✓ Audit fix: Saving tab opens Saving, not the parked Income.
- Canvas note: ✓ Done: Income tab removed.
- Canvas note: ✦ Changed (15 Dec): Trip row under Date: 🇹🇼 Taiwan on trip dates; tap for “Not in a trip” for something at home. Grooming & personal care and Miscellaneous removed from More.
- Canvas note: ✦ Updated: Income tab removed (parked). ✦ Updated: "Paid from" (and Trip, Paid with on trips) sit under Date, styled like Date. Account removed.

### C10 · redesigned
- Board: `docs/design/boards/C10.png`
- Title: C10 · Saving tab: into a fund  (copy of AddSaving)
- Route: /expenses/new (Saving tab)
- Taps: “New fund” → F4; “Date Today, 13 Dec” → PK1
- Canvas note: ✦ New (15 Dec): “Or towards a trip” with 🇯🇵 Japan. Taiwan is no longer a fund here; Emergency savings is picked by default.
- Canvas note: ♻ Reused (15 Dec): trip chips are plain chips with the flag in the icon spot; the extra date text is gone.
- Canvas note: ✦ Updated: Repeat next to Note, as on the Expense tab. No Details card on savings.

### C11 · redesigned
- Board: `docs/design/boards/C11.png`
- Title: C11 · Add by voice: talk (at home, pounds)
- Route: /expenses/voice
- Taps: “Read my expenses” → C12
- Canvas note: ✓ Audit fix: standard back button and centred title.
- Canvas note: ✦ Updated: new colours. The example starts with "Yesterday", and the hint says you can say a day.

### C12 · redesigned
- Board: `docs/design/boards/C12.png`
- Title: C12 · Claude reads it (at home)
- Route: /expenses/voice (reading)
- Taps: “Sorting your expenses… ✓ Found 6 things you bought ✓ You sai” → C13
- Canvas note: ✓ Audit fix: standard back button and centred title.
- Canvas note: ✦ Updated: new colours, and a line showing it picked up "yesterday".

### C13 · redesigned
- Board: `docs/design/boards/C13.png`
- Title: C13 · Check the entries (at home)
- Route: /expenses/voice (check entries)
- Taps: “Tap any row to change its name, amount, category or date” → C14; “{{saveLabel}}” → B1s
- Canvas note: ✓ Audit fix: standard back button and centred title; rate written "£1 = NT$40.85".
- Canvas note: ✦ Updated: new colours, plus a "Date for all" row to change every entry's date at once.

### C14 · redesigned
- Board: `docs/design/boards/C14.png`
- Title: C14 · Fix one row (at home)
- Route: /expenses/voice (fix one row sheet)
- Taps: “Remove” → C13; “Done” → C13
- Canvas note: ✓ Audit fix: standard back button and centred title.
- Canvas note: ✦ Changed (15 Dec): “Cash you paid NT$100” (the input) is on the left, Amount £2.45 on the right. Transport replaces Miscellaneous.
- Canvas note: ✦ Updated: new colours, plus a Date row to change this one entry's date.

### B1s · NEW
- Board: `docs/design/boards/B1s.png`
- Title: B1s · ★ NEW SCREEN · Saved by voice at home: back on Expenses (B1) with the saved toast (replaces C15) · ♻ copy of B1
- Route: /expenses (after voice save, toast)
- Taps: “Trips” → H1-2; “Analytics” → B7; “24 Nov – 23 Dec” → B6; “24 £42” → B2; “25 £12” → B2; “26” → B13; “27 £86” → B2; “28 £23” → B2; “29” → B13; “30 £16” → B2; “1 Dec £950” → B2; “2 £31” → B2; “3” → B13; “4 £65” → B2; “5 £32” → B2; “6 £128” → B2; “7 £18” → B2; “8 £10” → B2; “9 £54” → B2; “10 £12” → B2; “11” → B13; “12 £137” → B2; “14” → B3; “15 £12” → B3; “16” → B3; “17” → B3; “18 £35” → B3; “19” → B3; “20 £11” → B3; “21” → B3; “22 £25” → B3; “23 £40” → B3; “See all” → B5; “Pret A Manger Eating out & Socialising £6.40 Card” → B10; “Tesco Grocery £34.20 Card” → B10; “Pret Eating out & Socialising £6.95 Card” → B10; “Uber home Transport £14.20 Card” → B10; “Cinema Eating out & Socialising £24.00 Card” → B10; “Popcorn Eating out & Socialising £6.50 Card” → B10; “Boots Health and fitness £8.99 Card” → B10; “Sainsbury's Grocery £41.80 Card” → B10; “Waitrose Grocery £12.50 Card” → B10; “Uniqlo Shopping £54.30 Card” → B10; “Costa Coffee Eating out & Socialising £9.60 Card” → B10; “TfL Transport £18.00 Card” → B10; “See all” → E1; “Spotify Due Tue 15 Dec £11.99” → E7; “Gym Due Fri 18 Dec £35.00” → E7; “Netflix Due Sun 20 Dec £10.99” → E7; “Phone Due Tue 22 Dec £25.00” → E7; “Clearpay · Zara Due Wed 23 Dec £40.00” → E7; “Budget” → D1; “Settings” → I1; “Undo” → C13
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Decided: the header loses its unlabelled recurring icon. The way in is See all in the Coming up header, the same pattern as other sections. The total left to pay sits under the title, so the list has no summary row repeating it.
- Canvas note: ✦ New (15 Dec): C15 is gone. Saving by voice at home lands on the real Expenses page (B1) with the saved toast; the new expenses show in Recent. Undo goes back to the check screen (C13).

### C16 · NEW
- Board: `docs/design/boards/C16.png`
- Title: C16 · ★ NEW SCREEN · Import from a file
- Route: /settings/import
- Taps: “Date Date” → PK2; “Name Description” → PK2; “Amount Amount” → PK2; “Import 39 expenses” → B1
- Canvas note: ★ NEW SCREEN: was missing, now designed ✓ Audit fix: date range written "1–12 Dec".

### C17 · NEW
- Board: `docs/design/boards/C17.png`
- Title: C17 · ★ NEW SCREEN · EMPTY STATE · Voice: nothing understood
- Route: /expenses/voice (nothing understood)
- Taps: “Add manually” → C2; “Try again” → C11
- Canvas note: ★ NEW SCREEN: was missing, now designed


## CT · Add on a trip (only between a trip’s start and end dates)

### CT1 · redesigned
- Board: `docs/design/boards/CT1.png`
- Title: CT1 · + menu on a trip (same as C1; opens the trip versions)
- Route: + menu during a trip
- Taps: “Trips” → H1-2; “Budget” → D1; “Settings” → I1; “Import from a file” → C16; “Add manually” → CT2; “Add by voice” → CT11

### CT2 · redesigned
- Board: `docs/design/boards/CT2.png`
- Title: CT2 · Add manually on a trip: Trip row and Paid with show (copy of C2)
- Route: /expenses/new (during a trip)
- Taps: “Date Today, 13 Dec” → PK1; “{{o.label}} {{o.value}}” → PK2; “{{saveLabel}}” → H3-11

### CT4 · redesigned
- Board: `docs/design/boards/CT4.png`
- Title: CT4 · A name used before, on a trip (copy of C4)
- Route: /expenses/new (trip, known name)
- Taps: “Saving” → C10; “Date Today, 13 Dec” → PK1; “Paid from {{paidFrom}}” → PK2; “Save” → H3-11

### CT5 · redesigned
- Board: `docs/design/boards/CT5.png`
- Title: CT5 · A known word, on a trip (copy of C5)
- Route: /expenses/new (trip, keyword)
- Taps: “Saving” → C10; “Date Today, 13 Dec” → PK1; “Paid from {{paidFrom}}” → PK2; “Save” → H3-11

### CT6 · redesigned
- Board: `docs/design/boards/CT6.png`
- Title: CT6 · No match, on a trip (copy of C6)
- Route: /expenses/new (trip, no match)
- Taps: “Saving” → C10; “Date Today, 13 Dec” → PK1; “Paid from {{paidFrom}}” → PK2; “Save” → H3-11

### CT11 · redesigned
- Board: `docs/design/boards/CT11.png`
- Title: CT11 · Add by voice on a trip: NT$ and cash
- Route: /expenses/voice (trip)
- Taps: “Read my expenses” → CT12

### CT12 · redesigned
- Board: `docs/design/boards/CT12.png`
- Title: CT12 · Claude reads it: NT$ is cash
- Route: /expenses/voice (trip, reading)
- Taps: “Sorting your expenses… ✓ Found 9 things you bought ✓ You sai” → CT13

### CT13 · redesigned
- Board: `docs/design/boards/CT13.png`
- Title: CT13 · Check the entries: each row tagged 🇹🇼 Trip or At home; NT$ always goes to the trip
- Route: /expenses/voice (trip, check entries)
- Taps: “Tap a row to fix it. Tap 🇹🇼 Trip or At home to move it.” → CT14; “{{saveLabel}}” → H3-11s
- Canvas note: ℹ Rule (15 Dec): trip or at home, per expense. Money in a foreign currency (NT$, ¥) was spent abroad, so it always goes to the trip; its chip shows the amount and can’t be switched. Pounds on a trip’s dates go to the trip by default, unless Claude knows it’s an at-home thing (a bill like Spotify, rent). Tap 🇹🇼 Trip / At home to switch. Typing an expense works the same way: the Trip row on CT2.

### CT14 · redesigned
- Board: `docs/design/boards/CT14.png`
- Title: CT14 · Fix one row: cash you paid on the left
- Route: /expenses/voice (trip, fix one row)
- Taps: “Remove” → CT13; “Done” → CT13

### H3-11s · NEW
- Board: `docs/design/boards/H3-11s.png`
- Title: H3-11s · ★ NEW SCREEN · Saved by voice on a trip: the trip’s Expenses tab with the saved toast (replaces CT15) · ♻ copy
- Route: /expenses/trips/[id] (Expenses tab, toast)
- Taps: “Summary” → H3-5; “{{e.name}} {{e.cat}} {{e.amt}} {{e.how}}” → H3-13; “Undo” → CT13

### CT2j · NEW
- Board: `docs/design/boards/CT2j.png`
- Title: CT2j · ★ NEW SCREEN · Japan before the trip: add a cost paid from the Japan pot (from H2-4) · ♻ copy of CT2
- Route: /expenses/new (cost before a trip, from a trip pot)
- Taps: “Date Today, 13 Dec” → PK1; “{{o.label}} {{o.value}}” → PK2; “{{saveLabel}}” → H3-11b


## D · Budget: Spending

### D1 · redesigned
- Board: `docs/design/boards/D1.png`
- Title: D1 · Budget mid-month: “£189.86 a day · 11 days left” (tap → D1i), “in bills” row; tap the bar → D1t
- Route: /budget (Spending)
- Taps: “Saving” → F1; “Debts” → G1; “£189.86 a day · 11 days left” → D1i; “£122.98 in bills by 23 Dec 5 payments” → E1; “Add category” → D4; “Housing £0.00 left £950 paid on 1 Dec” → D3; “Grocery £87.57 left of £400” → D3; “Eating out & Socialising £21.50 left of £160” → D3; “Transport £58.00 left of £120” → D3; “Shopping £65.70 left of £120” → D3; “Health and fitness £40.00 left of £40 · nothing spent yet” → D3; “Subscription £47.98 left £22.98 left to pay · Spotify, Netfl” → D3; “Expenses” → B1; “Settings” → I1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Second way in: the Left to spend card ends with what is left to pay this budget; tapping it opens the same Recurring payments screen. Same numbers as the calendar.
- Canvas note: ✓ Audit fix: bottom nav added; title at the same height as the other tabs; Eating out icon and bar amber, Grocery green; "Eating out & Socialising", "Subscription", "Housing"; Grocery £87.57 left so totals add up.
- Canvas note: ✦ Changed (15 Dec, leftover standard): one line “£189.86 a day · 11 days left” replaces “spent of” and Safe to spend; “£122.98 in bills by 23 Dec”; the bar opens D1t. Shopping and Health and fitness added earlier tonight. Daily amount (decided 15 Dec, option 3): essentials still to buy and bills still due are both held back, each once.
- Canvas note: ✦ Updated: a ⋯ menu on each category, and long names shorten instead of wrapping.

### D1t · NEW
- Board: `docs/design/boards/D1t.png`
- Title: D1t · ★ NEW SCREEN · Budget: bar tapped shows a tooltip “£1,529.25 spent of £3,886.23” (from LX11b)
- Route: /budget (bar tooltip)
- Taps: “Saving” → F1; “Debts” → G1; “£1,529.25 spent of £3,886.23” → D1; “£189.86 a day · 11 days left” → D1i; “£122.98 in bills by 23 Dec 5 payments” → E1; “Add category” → D4; “Housing £0.00 left £950 paid on 1 Dec” → D3; “Grocery £87.57 left of £400” → D3; “Eating out & Socialising £21.50 left of £160” → D3; “Transport £58.00 left of £120” → D3; “Shopping £65.70 left of £120” → D3; “Health and fitness £40.00 left of £40 · nothing spent yet” → D3; “Subscription £47.98 left £22.98 left to pay · Spotify, Netfl” → D3; “Expenses” → B1; “Settings” → I1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Second way in: the Left to spend card ends with what is left to pay this budget; tapping it opens the same Recurring payments screen. Same numbers as the calendar.
- Canvas note: ★ NEW SCREEN (15 Dec): from the LX exploration

### D1i · NEW
- Board: `docs/design/boards/D1i.png`
- Title: D1i · ★ NEW SCREEN · Tap “£189.86 a day”: how it’s worked out (essentials and bills held back) · TEMPLATE
- Route: /budget (daily amount sheet) — new
- Taps: “Saving” → F1; “Debts” → G1; “£189.86 a day · 11 days left” → D1i; “£122.98 in bills by 23 Dec 5 payments” → E1; “Add category” → D4; “Housing £0.00 left £950 paid on 1 Dec” → D3; “Grocery £87.57 left of £400” → D3; “Eating out & Socialising £21.50 left of £160” → D3; “Transport £58.00 left of £120” → D3; “Shopping £65.70 left of £120” → D3; “Health and fitness £40.00 left of £40 · nothing spent yet” → D3; “Subscription £47.98 left £22.98 left to pay · Spotify, Netfl” → D3; “Expenses” → B1; “Settings” → I1; “Done” → D1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Second way in: the Left to spend card ends with what is left to pay this budget; tapping it opens the same Recurring payments screen. Same numbers as the calendar.
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Opened by tapping the “a day” line on the budget card (D1, D1t, D1b, D1c). TEMPLATE: same sheet for every budget, D1’s numbers shown. Rule (decided 15 Dec, option 3): free to spend = left to spend − essentials still to buy (what’s left in each need category: Housing, Grocery, Transport) − bills still due in want categories; ÷ days left, today included. A bill in a need category (rent in Housing) is already inside essentials, so it is never taken off twice: each need category holds back the larger of its money left and its bills still due. Below £0 shows £0.00 a day and the sheet says why.
- Canvas note: ★ NEW SCREEN (15 Dec): the “a day” line opens this sheet. Left to spend − essentials still to buy − bills still due = free to spend, ÷ days left.

### D2 · redesigned
- Board: `docs/design/boards/D2.png`
- Title: D2 · Tap ⋯ on a category  (copy of CategoriesMenu)
- Route: /budget (category ⋯ menu)
- Taps: “£122.98 in bills by 23 Dec 5 payments” → E1; “Add category” → D4; “Edit” → D7; “Expenses” → B1; “Settings” → I1
- Canvas note: ✓ Audit fix: rebuilt on D1's layout; only the ⋯ menu is new.
- Canvas note: ✦ Changed (15 Dec, leftover standard): same Left to spend card as D1 (one line, “in bills”).
- Canvas note: ✦ Updated: rebuilt on D1's layout (tabs at the very top, one category list); only the ⋯ menu is new here.

### D3 · NEW
- Board: `docs/design/boards/D3.png`
- Title: D3 · ★ NEW SCREEN · Tap a category: its own screen · TEMPLATE: same layout for every row
- Route: /budget/[categoryId]
- Taps: “Add expense” → C2; “See all 9 expenses” → D3e
- Canvas note: ✓ Audit fix: "See all 9 expenses" link.
- Canvas note: ℹ TEMPLATE (15 Dec): one layout for every budget category. Example shown: Eating out & Socialising. Same screen, other data: Housing £950 paid of £950 · Grocery £87.57 left of £400 · Eating out & Socialising £21.50 left of £160 · Transport £58.00 left of £120 · Shopping £65.70 left of £120 · Health and fitness £40.00 left of £40 · Subscription £47.98 left (Spotify, Netflix). Every category row on D1 opens this.
- Canvas note: ★ NEW SCREEN: was missing, now designed
- Canvas note: ✦ Changed (15 Dec): shows 5 expenses; “See all 9 expenses” expands the card in place (D3e) instead of opening All expenses. “9 expenses” dropped from the summary line.

### D3e · NEW
- Board: `docs/design/boards/D3e.png`
- Title: D3e · ★ NEW SCREEN · Category with all 9 expenses shown (D3’s “See all 9 expenses” expands the card); Show less
- Route: /budget/[categoryId] (expanded list)
- Taps: “Add expense” → C2; “Show less” → D3
- Canvas note: ★ NEW SCREEN (15 Dec): D3 with the card expanded to all 9 expenses; Show less folds it back to 5.

### D4 · redesigned
- Board: `docs/design/boards/D4.png`
- Title: D4 · Add category  (copy of NewCategory)
- Route: /budget/categories/new
- Taps: “{{saveLabel}}” → D1

### D5 · redesigned
- Board: `docs/design/boards/D5.png`
- Title: D5 · Type a name: icon picked for you  (copy of NewCatTyping)
- Route: /budget/categories/new (typing)
- Taps: “{{saveLabel}}” → D1

### D6 · redesigned
- Board: `docs/design/boards/D6.png`
- Title: D6 · Tap the icon to change it  (copy of NewCatIcons)
- Route: /budget/categories/new (icon sheet)
- Taps: “{{saveLabel}}” → D1

### D7 · redesigned
- Board: `docs/design/boards/D7.png`
- Title: D7 · Edit a category  (copy of EditCategory)
- Route: /budget/[categoryId]/edit
- Taps: “{{saveLabel}}” → D1

### D8 · redesigned
- Board: `docs/design/boards/D8.png`
- Title: D8 · Set new budget: “Left over · From your last budget £373.83” under Savings; spending money £4,260.06
- Route: /budget/edit (set new budget)
- Taps: “Add category” → D4; “Start on Thu 24 Dec” → D1c
- Canvas note: ★ NEW SCREEN: was missing, now designed

### D9 · redesigned
- Board: `docs/design/boards/D9.png`
- Title: D9 · Budget review: question card, “Where should the rest go?”, Carry over + Decide later
- Route: /review
- Taps: “Split it” → D9s; “Carry over £373.83” → D9c; “Decide later” → D1b; “See all” → B7; “Use £180” → D8
- Canvas note: ✦ Changed (15 Dec, leftover standard): question card (amount, “You spent… of…”, divider, “Where should the rest go?” as a title, H4-2 boxes, Carry over + Decide later in the card). Carry over opens D9c. The Eating out tip stays.
- Canvas note: ♻ Reused (15 Dec): the suggestion card now uses D8's “I got paid early” card with its switch.
- Canvas note: ★ NEW SCREEN: was missing, now designed

### D9c · NEW
- Board: `docs/design/boards/D9c.png`
- Title: D9c · ★ NEW SCREEN · Review just done: green line + toast with Undo
- Route: /review (just done)
- Taps: “See all” → B7; “Use £180” → D8; “Undo” → D9
- Canvas note: ★ NEW SCREEN (15 Dec): from the LX exploration

### D9r · NEW
- Board: `docs/design/boards/D9r.png`
- Title: D9r · ★ NEW SCREEN · Review, coming back later: H4-5 row “£373.83 left over · Carried into next budget” (from LX3)
- Route: /review (coming back later)
- Taps: “See all” → B7; “Use £180” → D8
- Canvas note: ★ NEW SCREEN (15 Dec): from the LX exploration

### D10 · NEW
- Board: `docs/design/boards/D10.png`
- Title: D10 · ★ NEW SCREEN · Over budget
- Route: /budget (over budget)
- Taps: “Saving” → F1; “Debts” → G1; “Move money” → D13; “Add category” → D4; “Eating out & Socialising £220.00 of £160.00 £60.00 over” → D3; “Shopping £152.00 of £120.00 £32.00 over” → D3; “Grocery £388.40 of £400.00 £11.60 left” → D3; “Transport £118.00 of £120.00 £2.00 left” → D3; “Expenses” → B1; “Settings” → I1
- Canvas note: ✓ Audit fix: bottom nav now matches every screen (gear icon for Settings); title at the same height as the other tabs; wide button 52px tall.
- Canvas note: ✦ Changed (15 Dec): Move money opens D13; category rows open D3.
- Canvas note: ★ NEW SCREEN: was missing, now designed

### D11 · NEW
- Board: `docs/design/boards/D11.png`
- Title: D11 · ★ NEW SCREEN · EMPTY STATE · Spending: no categories yet
- Route: /budget (no categories)
- Taps: “Saving” → F1; “Debts” → G1; “Add category” → D4; “Expenses” → B1; “Settings” → I1
- Canvas note: ✓ Audit fix: bottom nav now matches every screen (gear icon for Settings); title at the same height as the other tabs.
- Canvas note: ★ NEW SCREEN: was missing, now designed

### D12 · NEW
- Board: `docs/design/boards/D12.png`
- Title: D12 · ★ NEW SCREEN · EMPTY STATE · A category with nothing spent
- Route: /budget/[categoryId] (nothing spent)
- Taps: “Add expense” → C2
- Canvas note: ★ NEW SCREEN: was missing, now designed

### D1b · redesigned
- Board: `docs/design/boards/D1b.png`
- Title: D1b · Payday: “Action required” pill on “Last budget ended”, Review opens D9; “£86.03 a day”
- Route: /budget (payday, review not done)
- Taps: “Saving” → F1; “Debts” → G1; “Action required Last budget ended £373.83 left over Review” → D9; “£86.03 a day · 31 days left” → D1i; “£1,072.98 in bills by 23 Jan 6 payments” → E1; “Add category” → D4; “Housing £950.00 left of £950 · rent due 1 Jan” → D3; “Grocery £400.00 left of £400” → D3; “Eating out & Socialising £160.00 left of £160” → D3; “Transport £120.00 left of £120” → D3; “Shopping £120.00 left of £120” → D3; “Health and fitness £40.00 left of £40” → D3; “Subscription £60.00 left £60 to pay · Spotify, Netflix” → D3; “Expenses” → B1; “Settings” → I1
- Canvas note: ✦ Changed (15 Dec, leftover standard): card reads “Last budget ended · £373.83 left over” with an amber “Action required” pill; Review without the arrow, opens D9. Budget card one line + “in bills”. Daily amount (decided 15 Dec, option 3): essentials still to buy and bills still due are both held back, each once.
- Canvas note: ♻ Reused (15 Dec): the review banner is the trip banner from B1; the rest is D1.
- Canvas note: ★ NEW SCREEN: was missing, now designed

### D13 · NEW
- Board: `docs/design/boards/D13.png`
- Title: D13 · ★ NEW SCREEN · Over budget: cover the overspend (from D10 Move money)
- Route: /review (cover the overspend) — OverspendReview
- Taps: “Move £84.20” → D1; “Leave it: take it off the next budget” → D10
- Canvas note: ♻ Reused (15 Dec): rebuilt from Move money (F6b): the same amount card, the same rows with an amount field and what's left beside it, and the same “All covered” line. Red amount as on D10.
- Canvas note: ★ NEW SCREEN: was missing, now designed

### D9s · redesigned
- Board: `docs/design/boards/D9s.png`
- Title: D9s · D9 with Split it picked: button becomes “Split £373.83”, opens D9d
- Route: /review (Split it picked)
- Taps: “Next budget Default” → D9; “Split £373.83” → D9d; “Decide later” → D1b; “See all” → B7; “Use £180” → D8
- Canvas note: ✦ Changed (15 Dec, leftover standard): rebuilt from the new D9: Split it selected, “Split £373.83” opens D9d.

### D9d · NEW
- Board: `docs/design/boards/D9d.png`
- Title: D9d · ★ NEW SCREEN · Split what’s left (from D9s “Split £373.83”) · ♻ built from F6b
- Route: /review (split what is left) — new screen
- Taps: “Split £373.83” → D8

### D1c · redesigned
- Board: `docs/design/boards/D1c.png`
- Title: D1c · New budget, day 1 (from D8 Start): “£86.03 a day · 31 days left”, no left-over line
- Route: /budget (new budget, day 1)
- Taps: “Saving” → F1; “Debts” → G1; “£86.03 a day · 31 days left” → D1i; “£1,072.98 in bills by 23 Jan 6 payments” → E1; “Add category” → D4; “Housing £950.00 left of £950 · rent due 1 Jan” → D3; “Grocery £400.00 left of £400” → D3; “Eating out & Socialising £160.00 left of £160” → D3; “Transport £120.00 left of £120” → D3; “Shopping £120.00 left of £120” → D3; “Health and fitness £40.00 left of £40” → D3; “Subscription £60.00 left £60 to pay · Spotify, Netflix” → D3; “Expenses” → B1; “Settings” → I1
- Canvas note: ✦ Changed (15 Dec, leftover standard): one line “£86.03 a day · 31 days left”; no left-over line, it is shown in D8 when planning. Daily amount (decided 15 Dec, option 3): essentials still to buy and bills still due are both held back, each once.

### D9b-tip · do-not-build
- Board: `docs/design/boards/D9b-tip.png`
- Title: D9 · EXPLORATION · Tip button colour on amber (not chosen: tips keep the periwinkle text link)
- Route: — exploration, do not build


## E · Recurring payments

### E1 · redesigned
- Board: `docs/design/boards/E1.png`
- Title: E1 · Recurring payments: Upcoming  (copy of RecList)
- Route: /expenses/recurring
- Taps: “All” → E2; “Spotify Due Tue 15 Dec · every month £11.99” → E7; “Gym Due Fri 18 Dec · every month £35.00” → E7; “Netflix Due Sun 20 Dec · every month £10.99” → E7; “Phone Due Tue 22 Dec · every month £25.00” → E7; “Clearpay · Zara Due Wed 23 Dec · 2 of 4 left Pays off a debt” → E7; “Rent Due Fri 1 Jan · every month £950.00” → E7; “Spotify Due Fri 15 Jan · every month £11.99” → E7; “Rent Paid Tue 1 Dec ✓ £950.00” → E7
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN One screen, reached from both places. Upcoming answers "what is coming". A Clearpay row says which debt it pays off and links to it.

### E2 · redesigned
- Board: `docs/design/boards/E2.png`
- Title: E2 · Recurring payments: All  (copy of RecAll)
- Route: /expenses/recurring (All)
- Taps: “Upcoming” → E1; “Rent 1st · Needs £950.00” → E7; “Gym 18th · Wants £35.00” → E7; “Phone 22nd · Needs £25.00” → E7; “Spotify 15th · Wants £11.99” → E7; “Netflix 20th · Wants £10.99” → E7; “Clearpay · Zara 23rd · 2 of 4 left Pays off a debt £40.00” → E7; “Amazon Prime 14 Mar · Wants £95.00” → E7; “Disney+ Paused since Oct £7.99” → E7
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN All is for the rare jobs: adding, editing, pausing, ending. Grouped by how often they repeat, with Paused kept at the bottom instead of deleted.

### E3 · redesigned
- Board: `docs/design/boards/E3.png`
- Title: E3 · EMPTY STATE · Nothing set up: Coming up invites you  (copy of Rec1e)
- Route: /expenses (Coming up, nothing set up)
- Taps: “Trips” → H1-2; “Add a recurring payment” → E5; “See all expenses” → B5; “Budget” → D1; “Settings” → I1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN No recurring payments yet: Coming up stays on the screen as an invitation instead of disappearing, so the way in is always in the same place.
- Canvas note: ✓ Audit fix: nav added, frame taller; Trips button; amber/green icons; full category names; "Pret A Manger".

### E4 · redesigned
- Board: `docs/design/boards/E4.png`
- Title: E4 · EMPTY STATE · Nothing set up: Budget invites you  (copy of Rec1f)
- Route: /budget (no recurring set up)
- Taps: “Add your bills and subscriptions” → E5; “Add category” → D4; “Expenses” → B1; “Settings” → I1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN On Budget, the same row invites you to add them. Until you do, the daily amount can't hold money back for bills, so it's worth the nudge.
- Canvas note: ✓ Audit fix: bottom nav added; title at the same height as the other tabs; Eating out icon and bar amber, Grocery green; "Eating out & Socialising", "Subscription", "Housing"; Grocery £87.57 left so totals add up.
- Canvas note: ✦ Changed (15 Dec, leftover standard): same one-line Left to spend card (£201.04 a day · 11 days left). Daily amount (decided 15 Dec, option 3): essentials still to buy and bills still due are both held back, each once.

### E5 · redesigned
- Board: `docs/design/boards/E5.png`
- Title: E5 · EMPTY STATE · First visit  (copy of RecEmpty)
- Route: /expenses/recurring (first visit)
- Taps: “Rent” → E8; “Phone” → E8; “Council tax” → E8; “Energy” → E8; “Netflix” → E8; “Spotify” → E8; “Add a recurring payment” → E8
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN First visit: tapping a suggestion opens the add form with the name and category filled in. "Add a recurring payment" opens it blank.
- Canvas note: ✓ Audit fix: wide button 52px tall.
- Canvas note: ✦ Changed (15 Dec): suggestions and “Add a recurring payment” open E8.

### E6 · redesigned
- Board: `docs/design/boards/E6.png`
- Title: E6 · Two more ways in  (copy of Rec1g)
- Route: /expenses/recurring (suggestion card)
- Taps: “Trips” → H1-2; “Yes, add it” → E6y; “No” → E6n; “See all expenses” → B5; “Budget” → D1; “Settings” → I1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Two more ways in that need no hunting: the app spots a payment that repeats and asks (it already does this for imports), and the Add form's Repeat row turns any expense into a recurring payment as you log it.
- Canvas note: ✓ Audit fix: bottom nav added; frame made taller so the nav covers nothing; labelled Trips button in the header; Eating out icon and bar amber, Grocery green; "Eating out & Socialising" in full; "Pret A Manger".
- Canvas note: ✦ Changed (15 Dec): copy is a yes/no question, “Is Netflix a monthly payment? You paid £10.99 on 20 Sep, 20 Oct and 20 Nov.”, answered by “Yes, add it” (opens E6y) and “No” (opens E6n). Buttons stay 48 (EX1 picked).

### E6y · NEW
- Board: `docs/design/boards/E6y.png`
- Title: E6y · ★ NEW SCREEN · “Make it recurring” tapped: card goes, toast “Netflix is now a recurring payment” + Undo
- Route: /expenses/recurring (made recurring, toast)
- Taps: “Trips” → H1-2; “See all expenses” → B5; “Budget” → D1; “Settings” → I1; “Undo” → E6
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Two more ways in that need no hunting: the app spots a payment that repeats and asks (it already does this for imports), and the Add form's Repeat row turns any expense into a recurring payment as you log it.
- Canvas note: ★ NEW SCREEN (15 Dec): Make it recurring just makes it recurring; no new screen. Undo returns to E6.

### E6n · NEW
- Board: `docs/design/boards/E6n.png`
- Title: E6n · ★ NEW SCREEN · “Not recurring” tapped: card goes, toast “Okay, we won’t ask about Netflix again” + Undo
- Route: /expenses/recurring (not recurring, toast)
- Taps: “Trips” → H1-2; “See all expenses” → B5; “Budget” → D1; “Settings” → I1; “Undo” → E6
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Two more ways in that need no hunting: the app spots a payment that repeats and asks (it already does this for imports), and the Add form's Repeat row turns any expense into a recurring payment as you log it.
- Canvas note: ✓ Fixed (15 Dec): one pot per trip. A trip's money is saved and spent from the same pot, so Taiwan is no longer a fund. On the Saving tab (F1, F2) it sits under Trips as “spending now”, next to Japan “saving”. Saved total £2,800.00; the £1,617.60 being spent in Taiwan is shown apart.
- Canvas note: ★ NEW SCREEN (15 Dec): Not recurring just dismisses the suggestion. Replaces B10n (removed: it opened the expense, which wasn’t the intent).

### E7 · NEW
- Board: `docs/design/boards/E7.png`
- Title: E7 · ★ NEW SCREEN · Tap a payment: view and edit it · TEMPLATE: same layout for every row
- Route: /expenses/recurring/[id] — new route
- Taps: “How often Monthly” → PK2; “Next payment Sun 20 Dec” → PK1; “Category Subscription” → PK2; “Paid from Spending money” → PK2; “Pays off a debt No” → PK2; “Pause this payment” → E2; “Delete” → E2; “Save” → E1
- Canvas note: ✓ Audit fix: field corners 12px.
- Canvas note: ℹ TEMPLATE (15 Dec): one layout for every recurring payment. Example shown: Netflix. Same screen, other data: Spotify £11.99 monthly, next Tue 15 Dec · Gym £35.00 monthly, Fri 18 Dec · Netflix £10.99 monthly, Sun 20 Dec · Phone £25.00 monthly, Tue 22 Dec · Clearpay · Zara £40.00, 2 of 4 left, pays off a debt · Rent £950.00 monthly, Fri 1 Jan. Every row on E1 opens this.
- Canvas note: ★ NEW SCREEN: was missing, now designed ✦ Updated: "Paid from" (and Trip, Paid with on trips) sit under Date, styled like Date. Account removed.

### E8 · NEW
- Board: `docs/design/boards/E8.png`
- Title: E8 · ★ NEW SCREEN · Add a recurring payment
- Route: /expenses/recurring/new — new route
- Taps: “Add payment” → E1
- Canvas note: ♻ Reused (15 Dec): built from C4 (name field, chips, smart category line, rows). Pills fit on 2 lines.
- Canvas note: ★ NEW SCREEN: was missing, now designed


## F · Budget: Saving

### F1 · redesigned
- Board: `docs/design/boards/F1.png`
- Title: F1 · Saving tab: your funds  (copy of Funds)
- Route: /budget (Saving)
- Taps: “Spending” → D1; “Debts” → G1; “Move” → F6; “Add fund” → F4; “All trips” → H1-2; “🇹🇼 Taiwan £1,617.60 left Spending now · day 10 of 43 £47 a d” → H3-5; “🇯🇵 Japan £800.00 Saving · £800 of £2,000 in 112 days” → H2-2; “Expenses” → B1; “Settings” → I1
- Canvas note: ✓ Audit fix: bottom nav now matches every screen (gear icon for Settings); title at the same height as the other tabs; big amount 34px like Spending; "June 2027".
- Canvas note: ✦ New (15 Dec): “Trips” card: Taiwan spending now (£1,617.60 left) and Japan saving (£800 of £2,000). Taiwan left the Funds list. Saved total £2,800.00.
- Canvas note: ✦ Updated: title and action moved inside the card, matching Categories.

### F2 · redesigned
- Board: `docs/design/boards/F2.png`
- Title: F2 · Tap ⋯ on a fund  (copy of FundsMenu)
- Route: /budget (fund ⋯ menu)
- Taps: “Spending” → D1; “Debts” → G1; “Move” → F6; “Add fund” → F4; “All trips” → H1-2; “🇹🇼 Taiwan £1,617.60 left Spending now · day 10 of 43 £47 a d” → H3-5; “🇯🇵 Japan £800.00 Saving · £800 of £2,000 in 112 days” → H2-2; “Expenses” → B1; “Settings” → I1
- Canvas note: ✓ Audit fix: bottom nav now matches every screen (gear icon for Settings); title at the same height as the other tabs; big amount 34px like Spending; "June 2027".
- Canvas note: ✦ New (15 Dec): same Trips card and £2,800.00 total as F1. The ⋯ menu now opens on Emergency savings.
- Canvas note: ✦ Updated: title and action moved inside the card, matching Categories.

### F3 · redesigned
- Board: `docs/design/boards/F3.png`
- Title: F3 · Tap a fund: its own screen  (copy of FundDetail) · TEMPLATE: same layout for every row
- Route: /budget/funds/[fundId]
- Taps: 
- Canvas note: ✦ Changed (15 Dec): shows Emergency savings (£1,900 of £5,000), since Taiwan is no longer a fund.
- Canvas note: ℹ TEMPLATE (15 Dec): one layout for every fund. Example shown: Emergency savings. Same screen, other data: Emergency savings £1,900 of £5,000 (38%), no date · Investment £100, no target. Trips have their own screens (H2, H3). Every fund row on F1 opens this.
- Canvas note: ✦ Updated: the heading is no longer all caps.

### F4 · redesigned
- Board: `docs/design/boards/F4.png`
- Title: F4 · Add fund  (copy of NewFund)
- Route: /budget/funds/new
- Taps: “Add fund” → F1
- Canvas note: ✓ Audit fix: icon hint copy matches D5.

### F6 · NEW
- Board: `docs/design/boards/F6.png`
- Title: F6 · ★ NEW SCREEN · Move money into funds
- Route: /budget (move money into funds) — MoveSavingsSheet
- Taps: “Move £400.00” → F1
- Canvas note: ✓ Audit fix: fund icons match F1.
- Canvas note: ✦ New (15 Dec): Taiwan fund row gone (it's the trip's money now); Japan trip takes its 30% (£120). Heading “Split it across funds and trips”.
- Canvas note: ★ NEW SCREEN: was missing, now designed

### F7 · NEW
- Board: `docs/design/boards/F7.png`
- Title: F7 · ★ NEW SCREEN · EMPTY STATE · No funds yet
- Route: /budget (Saving, no funds)
- Taps: “Spending” → D1; “Debts” → G1; “Add fund” → F4; “Expenses” → B1; “Settings” → I1
- Canvas note: ✓ Audit fix: bottom nav now matches every screen (gear icon for Settings); title at the same height as the other tabs.
- Canvas note: ★ NEW SCREEN: was missing, now designed

### F6b · NEW
- Board: `docs/design/boards/F6b.png`
- Title: F6b · ★ NEW SCREEN · Move money into funds: Amount selected
- Route: /budget (move money, Amount)
- Taps: “Move £400.00” → F1
- Canvas note: ✓ Audit fix: fund icons match F1.
- Canvas note: ✦ New (15 Dec): Taiwan fund row gone; Japan trip £120.00 (30%).
- Canvas note: ★ NEW SCREEN: F6 with Amount selected. Type an amount per fund; its share of £400 shows beside it.


## G · Budget: Debts

### G1 · redesigned
- Board: `docs/design/boards/G1.png`
- Title: G1 · Debts tab: what you owe  (copy of Debts)
- Route: /budget (Debts)
- Taps: “Spending” → D1; “Saving” → F1; “Add debt” → G5; “{{r.name}} {{r.left}} {{r.line}} {{r.right}}” → G3; “Expenses” → B1; “Settings” → I1
- Canvas note: ✓ Audit fix: bottom nav now matches every screen (gear icon for Settings); title at the same height as the other tabs; big amount 34px like Spending.
- Canvas note: ✦ Updated: title and action moved inside the card, matching Categories.

### G2 · redesigned
- Board: `docs/design/boards/G2.png`
- Title: G2 · Tap ⋯ on a debt  (copy of DebtsMenu)
- Route: /budget (debt ⋯ menu)
- Taps: “Spending” → D1; “Saving” → F1; “Add debt” → G5; “{{r.name}} {{r.left}} {{r.line}} {{r.right}}” → G3; “Expenses” → B1; “Settings” → I1
- Canvas note: ✓ Audit fix: bottom nav now matches every screen (gear icon for Settings); title at the same height as the other tabs; big amount 34px like Spending.
- Canvas note: ✦ Updated: title and action moved inside the card, matching Categories.

### G3 · redesigned
- Board: `docs/design/boards/G3.png`
- Title: G3 · Tap a debt: its own screen  (copy of DebtDetail)
- Route: /budget/debts/[debtId]
- Taps: “Log a payment” → G4
- Canvas note: ✦ Updated: the heading is no longer all caps.

### G4 · redesigned
- Board: `docs/design/boards/G4.png`
- Title: G4 · Log a payment  (copy of DebtPayment)
- Route: /expenses/new (log a debt payment)
- Taps: “Saving” → C10; “Save” → G3
- Canvas note: ✓ Audit fix: amount 56px like the other add screens.

### G5 · redesigned
- Board: `docs/design/boards/G5.png`
- Title: G5 · Add debt  (copy of NewDebt)
- Route: /budget/debts/new
- Taps: “Add debt” → G1
- Canvas note: ✓ Audit fix: icon hint copy matches D5.

### G6 · redesigned
- Board: `docs/design/boards/G6.png`
- Title: G6 · EMPTY STATE · No debts yet  (copy of DebtsEmpty)
- Route: /budget (Debts, none)
- Taps: “Spending” → D1; “Saving” → F1; “Add debt” → G5; “{{r.name}} {{r.left}} {{r.line}} {{r.right}}” → G3; “Expenses” → B1; “Settings” → I1
- Canvas note: ✓ Audit fix: bottom nav now matches every screen (gear icon for Settings); title at the same height as the other tabs.
- Canvas note: ✦ Updated: title and action moved inside the card, matching Categories.


## H1 · Trips: find Trips and make a trip

### H1-1 · redesigned
- Board: `docs/design/boards/H1-1.png`
- Title: H1-1 · EMPTY STATE · Trips: none yet  (copy of J02)
- Route: /expenses/trips
- Taps: “Add a trip” → H1-3
- Canvas note: ✓ Audit fix: empty-state button is the in-card pill.

### H1-2 · redesigned
- Board: `docs/design/boards/H1-2.png`
- Title: H1-2 · Trips list: now, coming up, past  (copy of J03)
- Route: /expenses/trips
- Taps: “Add a trip” → H1-3; “🇹🇼 Taiwan Day 10 of 43 · £312.40 spent £23.17 today” → H3-5; “🇯🇵 Japan 4–18 Apr · saved £800 of £2,000 In 112 days” → H2-2; “🇵🇹 Lisbon 20–23 May · no budget In 158 days” → H2-1; “🇫🇷 Paris Aug 2026 · 5 days · £97 a day £486.20” → H4-5; “🇪🇸 Barcelona May 2026 · 4 days · £88 a day £352.75” → H4-5
- Canvas note: ✓ Decided (15 Dec): this list (J03), with “Add a trip” beside Now. H4-9 now matches it.

### H1-3 · redesigned
- Board: `docs/design/boards/H1-3.png`
- Title: H1-3 · New trip: empty  (copy of J04)
- Route: /expenses/trips/new (and its sheets)
- Taps: “Dates Choose” → H1-8; “Add stops, for a trip to several places” → H3-15; “Set a budget Optional. Plan it and save for it” → H1-9
- Canvas note: ✦ Changed (15 Dec): “Add stops, for a trip to several places” opens H3-15.

### H1-4 · redesigned
- Board: `docs/design/boards/H1-4.png`
- Title: H1-4 · Flag: tap to change  (copy of Flag1)
- Route: /expenses/trips/new (and its sheets)
- Taps: “Dates Choose” → H1-8; “Set a budget Optional. Plan it and save for it” → H1-9; “Done” → H1-3
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Tapping the flag opens this sheet. The flag picked from the name is ticked at the top; the plane is always second, for trips to several places.

### H1-5 · redesigned
- Board: `docs/design/boards/H1-5.png`
- Title: H1-5 · Flag: searching  (copy of Flag2)
- Route: /expenses/trips/new (and its sheets)
- Taps: “Dates Choose” → H1-8; “Set a budget Optional. Plan it and save for it” → H1-9; “Done” → H1-3
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Search matches countries and big cities, so "Lisbon" finds Portugal. Tap a row to choose it; the sheet closes.

### H1-6 · redesigned
- Board: `docs/design/boards/H1-6.png`
- Title: H1-6 · Flag: no match in the name  (copy of Flag3)
- Route: /expenses/trips/new (and its sheets)
- Taps: “Dates Choose” → H1-8; “Set a budget Optional. Plan it and save for it” → H1-9
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN When the name is not a place, the plane stays. No message: the trip still works, and the flag can be changed any time.
- Canvas note: ✓ Fixed (15 Dec): Japan's £2,000 is its trip budget, and the £800 saved for it shows on the Saving tab under Trips (F1, F2). Set aside on H2-2 and H2-3 opens C10b with Japan picked, and Move money (F6, F6b) can send money to Japan.

### H1-7 · redesigned
- Board: `docs/design/boards/H1-7.png`
- Title: H1-7 · Flag: several countries  (copy of Flag4)
- Route: /expenses/trips/new (and its sheets)
- Taps: “Dates Choose” → H1-8; “Set a budget Optional. Plan it and save for it” → H1-9
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN When the name has two or more countries, the plane is used instead of picking one. Tap it to choose a single flag if you prefer.

### H1-8 · redesigned
- Board: `docs/design/boards/H1-8.png`
- Title: H1-8 · Choose dates  (copy of J05)
- Route: /expenses/trips/new (and its sheets)
- Taps: “Dates Choose” → H1-8; “Set a budget Optional. Plan it and save for it” → H1-9; “Done” → H1-9

### H1-9 · redesigned
- Board: `docs/design/boards/H1-9.png`
- Title: H1-9 · Just track it (no budget)  (copy of J06)
- Route: /expenses/trips/new (and its sheets)
- Taps: “Dates 4–18 Apr 2027” → H1-8; “Set a budget Optional. Plan it and save for it” → H1-10; “Create trip” → H1-2
- Canvas note: ✓ Audit fix: date ranges written "4–18 Apr" / "4 Dec – 15 Jan".

### H1-10 · redesigned
- Board: `docs/design/boards/H1-10.png`
- Title: H1-10 · With a budget: total, then known costs  (copy of E1)
- Route: /expenses/trips/new (and its sheets)
- Taps: “Flights Dearest option £600 Estimate” → H1-12; “Add a cost” → H1-11; “Create trip” → H2-2
- Canvas note: ✓ Audit fix: date ranges written "4–18 Apr" / "4 Dec – 15 Jan".

### H1-11 · redesigned
- Board: `docs/design/boards/H1-11.png`
- Title: H1-11 · Add a cost  (copy of E2)
- Route: /expenses/trips/new (and its sheets)
- Taps: “Flights Dearest option £600 Estimate” → H1-12; “Add a cost” → H1-11; “Done” → H1-10; “Add cost” → H1-10
- Canvas note: ✓ Audit fix: Estimate/Booked uses the shared tab control; date ranges written "4–18 Apr" / "4 Dec – 15 Jan".

### H1-12 · redesigned
- Board: `docs/design/boards/H1-12.png`
- Title: H1-12 · Booked: the real price  (copy of E3)
- Route: /expenses/trips/new (and its sheets)
- Taps: “Flights Dearest option £600 Estimate” → H1-12; “Add a cost” → H1-11; “Done” → H1-10; “Mark as booked” → H1-13
- Canvas note: ✓ Audit fix: date ranges written "4–18 Apr" / "4 Dec – 15 Jan".

### H1-13 · redesigned
- Board: `docs/design/boards/H1-13.png`
- Title: H1-13 · Booked for less  (copy of E3b)
- Route: /expenses/trips/new (and its sheets)
- Taps: “Flights £100 under your estimate £500 Booked” → H1-12; “Add a cost” → H1-11; “Undo” → H1-12; “Create trip” → H2-2
- Canvas note: ✓ Audit fix: date ranges written "4–18 Apr" / "4 Dec – 15 Jan".


## H2 · Trips: before the trip

### H2-1 · redesigned
- Board: `docs/design/boards/H2-1.png`
- Title: H2-1 · Coming up, no budget  (copy of J08)
- Route: /expenses/trips/[id]
- Taps: “Summary” → H2-1; “Add a cost” → H1-11; “Set a budget” → H1-10
- Canvas note: ✓ Audit fix: date ranges written "4–18 Apr" / "4 Dec – 15 Jan".
- Canvas note: ✦ Updated: trip card uses the shared layout (label, amount, spent line, footer with action).

### H2-2 · redesigned
- Board: `docs/design/boards/H2-2.png`
- Title: H2-2 · Coming up, saving on track  (copy of E4)
- Route: /expenses/trips/[id]
- Taps: “Summary” → H2-2; “Expenses” → H2-4; “Set aside” → C10b; “Add a cost” → H1-11
- Canvas note: ✓ Audit fix: date ranges written "4–18 Apr" / "4 Dec – 15 Jan".
- Canvas note: ✦ Changed (15 Dec): Set aside opens C10b, with Japan already picked.

### H2-3 · redesigned
- Board: `docs/design/boards/H2-3.png`
- Title: H2-3 · Coming up, saving behind  (copy of J10)
- Route: /expenses/trips/[id]
- Taps: “Summary” → H2-3; “Expenses” → H2-4; “Set aside” → C10b
- Canvas note: ✓ Audit fix: date ranges written "4–18 Apr" / "4 Dec – 15 Jan".
- Canvas note: ✦ Changed (15 Dec): Set aside opens C10b, with Japan already picked.

### H2-4 · redesigned
- Board: `docs/design/boards/H2-4.png`
- Title: H2-4 · EMPTY STATE · Expenses tab: nothing yet  (copy of J13)
- Route: /expenses/trips/[id]
- Taps: “Summary” → H2-2; “Expenses” → H2-4; “Add expense” → CT2j
- Canvas note: ✓ Audit fix: empty-state button is the in-card pill; empty-state icon blue; "Add expense"; date ranges written "4–18 Apr" / "4 Dec – 15 Jan".

### C10b · NEW
- Board: `docs/design/boards/C10b.png`
- Title: C10b · ★ NEW SCREEN · Set aside from a trip: the trip is picked
- Route: /expenses/new (Saving tab, trip picked)
- Taps: “New fund” → F4; “Date Today, 13 Dec” → PK1
- Canvas note: ✦ Changed (15 Dec): Taiwan removed from the funds; Japan still picked.
- Canvas note: ★ NEW SCREEN: C10 opened from a trip, with the trip picked


## H3 · Trips: during the trip

### H3-1 · redesigned
- Board: `docs/design/boards/H3-1.png`
- Title: H3-1 · Banner on Expenses  (copy of T1b)
- Route: /expenses (trip banner)
- Taps: “Trips” → H1-2; “🇹🇼 Taiwan · day 10 of 43 £1,617.60 left · £47.58 a day Open” → H3-5; “Budget” → D1; “Settings” → I1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN 1b. While a trip runs, a banner sits above the calendar: where you are, how much trip money is left and what that means a day. Tap it to open the trip.
- Canvas note: ✓ Audit fix: bottom nav now matches every screen (gear icon for Settings).

### H3-2 · redesigned
- Board: `docs/design/boards/H3-2.png`
- Title: H3-2 · Banner on Budget  (copy of T1c)
- Route: /budget (trip banner)
- Taps: “🇹🇼 Taiwan · day 10 of 43 £1,617.60 left · £47.58 a day Open” → H3-5; “Expenses” → B1; “Settings” → I1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN 1c. While a trip runs, the same banner sits at the top of Budget too. It disappears the day after the trip ends (then the trip shows its after-trip summary).
- Canvas note: ✓ Audit fix: bottom nav now matches every screen (gear icon for Settings).

### H3-3 · redesigned
- Board: `docs/design/boards/H3-3.png`
- Title: H3-3 · + menu during a trip  (copy of T1d)
- Route: + menu during a trip
- Taps: “Trips” → H1-2; “🇹🇼 Taiwan · day 10 of 43 £1,617.60 left · £47.58 a day Open” → H3-5; “Budget” → D1; “Settings” → I1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN 1d. During a trip, Add manually becomes Add to Taiwan trip, so trip spending lands in the trip by default. Import moved here from the header.
- Canvas note: ✓ Audit fix: bottom nav now matches every screen (gear icon for Settings).

### H3-4 · redesigned
- Board: `docs/design/boards/H3-4.png`
- Title: H3-4 · First expense abroad: make a trip?  (copy of T1e)
- Route: /expenses (AbroadPrompt)
- Taps: “Trips” → H1-2; “Not now” → B1; “Add a trip” → H1-3; “Budget” → D1; “Settings” → I1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN 1e. Shown once, right after the first expense in another currency (or foreign cash, or a voice entry with NT$). Dismiss with ✕ or Not now and it never returns for that trip.
- Canvas note: ✓ Audit fix: bottom nav now matches every screen (gear icon for Settings).
- Canvas note: ✦ Changed (15 Dec): “Add a trip” opens the blank new-trip form (H1-3) instead of the Japan form.

### H3-5 · redesigned
- Board: `docs/design/boards/H3-5.png`
- Title: H3-5 · Taiwan with its pot: spending money left
- Route: /expenses/trips/[id]
- Taps: “Summary” → H3-5; “Expenses” → H3-11; “Add a cost” → H4-10; “Take out cash” → H3-14
- Canvas note: ✦ Changed (15 Dec): Taiwan now shows its pot, like Japan's H3-6: £1,617.60 left of £1,930, £47.58 a day for 34 days; card money £1,514.42 and cash £103.18 (NT$4,215). The no-budget layout moved to H3-5n.

### H3-6 · redesigned
- Board: `docs/design/boards/H3-6.png`
- Title: H3-6 · With a budget: spending money left  (copy of E5)
- Route: /expenses/trips/[id]
- Taps: “Summary” → H3-6; “Expenses” → H3-11b; “Add a cost” → H3-7; “Add a cost” → H1-11
- Canvas note: ✓ Audit fix: date ranges written "4–18 Apr" / "4 Dec – 15 Jan".

### H3-7 · redesigned
- Board: `docs/design/boards/H3-7.png`
- Title: H3-7 · Add a cost while away  (copy of E6)
- Route: /expenses/trips/[id]
- Taps: “Summary” → H3-7; “Expenses” → H3-11b; “Done” → H3-6; “Add cost” → H3-8
- Canvas note: ✓ Audit fix: Estimate/Booked uses the shared tab control; date ranges written "4–18 Apr" / "4 Dec – 15 Jan".

### H3-8 · redesigned
- Board: `docs/design/boards/H3-8.png`
- Title: H3-8 · Plans changed: new daily figure  (copy of E7)
- Route: /expenses/trips/[id]
- Taps: “Summary” → H3-8; “Expenses” → H3-11b; “Undo” → H3-6; “Add a cost” → H3-7
- Canvas note: ✓ Audit fix: date ranges written "4–18 Apr" / "4 Dec – 15 Jan".

### H3-9 · redesigned
- Board: `docs/design/boards/H3-9.png`
- Title: H3-9 · Running low  (copy of J12b)
- Route: /expenses/trips/[id]
- Taps: “Summary” → H3-9; “Expenses” → H3-11; “Take out cash” → H3-14
- Canvas note: ✓ Audit fix: Taiwan budget £1,930.
- Canvas note: ✦ Changed (15 Dec): pounds first. Cash £10.16, NT$415 left.

### H3-10 · redesigned
- Board: `docs/design/boards/H3-10.png`
- Title: H3-10 · Trip money used up  (copy of J12c)
- Route: /expenses/trips/[id]
- Taps: “Summary” → H3-10; “Expenses” → H3-11; “Add money” → C10

### H3-11 · redesigned
- Board: `docs/design/boards/H3-11.png`
- Title: H3-11 · Expenses tab: where it went  (copy of TripExpenses)
- Route: /expenses/trips/[id]
- Taps: “Summary” → H3-5; “{{e.name}} {{e.cat}} {{e.amt}} {{e.how}}” → H3-13
- Canvas note: ✓ Audit fix: Fun & activities merged into Eating out; today £23.17; "Key ring game"; amber/green colours.

### H3-12 · redesigned
- Board: `docs/design/boards/H3-12.png`
- Title: H3-12 · Add an expense while away  (copy of J15)
- Route: /expenses/new (on a trip)
- Taps: “Date Today, 13 Dec” → PK1; “Trip 🇹🇼 Taiwan (from the date)” → PK2; “Paid with Cash” → PK2; “Paid from Taiwan trip” → PK2; “Add another” → H3-5; “Save” → H3-5
- Canvas note: ✓ Audit fix: rebuilt to match the H3-13 form (labels above fields, category chips); field corners 12px.
- Canvas note: ✦ Changed (15 Dec): pounds first. £2.94, with “NT$120 cash · £1 = NT$40.85, the rate from your withdrawal”.

### H3-13 · redesigned
- Board: `docs/design/boards/H3-13.png`
- Title: H3-13 · Edit an expense on a trip  (copy of TripExpenseEdit)
- Route: /expenses/[id] (trip expense)
- Taps: “Date Sat 12 Dec” → PK1; “Trip 🇹🇼 Taiwan (from the date)” → PK2; “Paid with Cash” → PK2; “Paid from Taiwan trip” → PK2; “Delete” → H3-11; “Save” → H3-11
- Canvas note: ✓ Audit fix: category set to Eating out & Socialising; Fun & activities chip removed; field corners 12px.
- Canvas note: ✦ Changed (15 Dec): pounds first. £4.90, with NT$200 cash under it.
- Canvas note: ✦ Updated: "Paid from" (and Trip, Paid with on trips) sit under Date, styled like Date. Account removed.

### H3-14 · redesigned
- Board: `docs/design/boards/H3-14.png`
- Title: H3-14 · Take out cash  (copy of TripCashOut)
- Route: /expenses/cash/new
- Taps: “Date Today, 13 Dec” → PK1; “Take out cash” → H3-5
- Canvas note: ✓ Audit fix: rate written "£1 = NT$40.85".
- Canvas note: ✦ Changed (15 Dec): “Your bank took £122.40” is now the bold figure; the line under it says cash spent from this is counted at this rate.

### H3-15 · redesigned
- Board: `docs/design/boards/H3-15.png`
- Title: H3-15 · New trip: add stops as you go  (copy of FA4)
- Route: /expenses/trips/new
- Taps: “Add a stop” → H3-17; “Create trip” → H3-16
- Canvas note: ✓ Audit fix: date ranges written "4–18 Apr" / "4 Dec – 15 Jan".

### H3-16 · redesigned
- Board: `docs/design/boards/H3-16.png`
- Title: H3-16 · One trip, with stops inside it  (copy of FA1)
- Route: /expenses/trips/[id]
- Taps: “Summary” → H3-16; “Add a stop” → H3-17; “Bangkok £312 1–6 Mar · 6 days £52 a day” → H3-18; “Chiang Mai £96 7–28 Mar · day 3 Now £32 a day” → H3-18; “Pai — Dates not set” → H3-17
- Canvas note: ✓ Audit fix: date ranges written "4–18 Apr" / "4 Dec – 15 Jan".

### H3-17 · redesigned
- Board: `docs/design/boards/H3-17.png`
- Title: H3-17 · Add a stop  (copy of FA2)
- Route: /expenses/trips/[id]
- Taps: “Summary” → H3-17; “Done” → H3-16; “Add stop” → H3-16
- Canvas note: ✓ Audit fix: date ranges written "4–18 Apr" / "4 Dec – 15 Jan".

### H3-18 · redesigned
- Board: `docs/design/boards/H3-18.png`
- Title: H3-18 · Tap a stop: that place's spending  (copy of FA3)
- Route: /expenses/trips/[id]
- Taps: 
- Canvas note: ✓ Audit fix: "Eating out & Socialising" in full; date ranges written "4–18 Apr" / "4 Dec – 15 Jan".

### H3-19 · NEW
- Board: `docs/design/boards/H3-19.png`
- Title: H3-19 · ★ NEW SCREEN · EMPTY STATE · During a trip, nothing spent yet
- Route: /expenses/trips/[id]
- Taps: “Summary” → H3-19; “Expenses” → H3-11; “Add a cost” → H3-7; “Add expense” → CT2; “Take out cash” → H3-14
- Canvas note: ✓ Audit fix: Taiwan budget £1,930.
- Canvas note: ★ NEW SCREEN: was missing, now designed

### H3-11b · NEW
- Board: `docs/design/boards/H3-11b.png`
- Title: H3-11b · ★ NEW SCREEN · Japan: Expenses tab
- Route: /expenses/trips/[id]
- Taps: “Summary” → H3-6; “{{e.name}} {{e.cat}} {{e.amt}} {{e.how}}” → B10
- Canvas note: ★ NEW SCREEN: was missing, now designed

### H3-5n · redesigned
- Board: `docs/design/boards/H3-5n.png`
- Title: H3-5n · Pattern: a trip with no budget, just tracking (old H3-5, Taiwan numbers as an example)
- Route: /expenses/trips/[id]
- Taps: “Summary” → H3-5n; “Expenses” → H3-11; “Set a budget” → H4-10
- Canvas note: Kept as a pattern: what a trip looks like when it has no budget. Nothing links here now, because Taiwan has a pot.


## H4 · Trips: after the trip, and managing it

### H4-1 · redesigned
- Board: `docs/design/boards/H4-1.png`
- Title: H4-1 · Ended, no budget  (copy of J16)
- Route: /expenses/trips/[id]
- Taps: “Summary” → H4-1; “Expenses” → H3-11

### H4-2 · redesigned
- Board: `docs/design/boards/H4-2.png`
- Title: H4-2 · Trip ended with money left: question card, “Where should the rest go?”, Move £158.20 + Decide later
- Route: /expenses/trips/[id]
- Taps: “Expenses” → H3-11; “Move £158.20” → H4-3; “Decide later” → H1-2; “£30.35 cash still in your pocket NT$1,240 left over Decide” → H4-8
- Canvas note: ✓ Audit fix: field corners 12px; money goes to Emergency savings (was "Savings fund").
- Canvas note: ✦ Changed (15 Dec, leftover standard): question card: “You spent £3,071.80 of your £3,230 plan”, divider, “Where should the rest go?” title, boxes, Move £158.20 + Decide later. Cash card (opens H4-8) unchanged.
- Canvas note: ♻ Reused (15 Dec): the leftover-cash card now uses the trip banner from B1 (border, “Decide ›”).

### H4-3 · redesigned
- Board: `docs/design/boards/H4-3.png`
- Title: H4-3 · Moved: confirmation  (copy of J19)
- Route: /expenses/trips/[id]
- Taps: “Summary” → H4-3; “Expenses” → H3-11
- Canvas note: ✓ Audit fix: money goes to Emergency savings (was "Savings fund").

### H4-4 · redesigned
- Board: `docs/design/boards/H4-4.png`
- Title: H4-4 · Ended over budget  (copy of J17b)
- Route: /expenses/trips/[id]
- Taps: “Summary” → H4-4; “Expenses” → H3-11
- Canvas note: ✦ Updated: trip card uses the shared layout (label and status, amount, bar, spent line, footer).

### H4-5 · redesigned
- Board: `docs/design/boards/H4-5.png`
- Title: H4-5 · A past trip  (copy of J18)
- Route: /expenses/trips/[id]
- Taps: “Summary” → H4-5
- Canvas note: ✓ Audit fix: money goes to Emergency savings (was "Savings fund").

### H4-6 · redesigned
- Board: `docs/design/boards/H4-6.png`
- Title: H4-6 · Trip ⋯ menu  (copy of J20)
- Route: /expenses/trips/[id]
- Taps: “Summary” → H4-6; “Done” → H3-5; “Edit name and dates” → H4-10; “Change the budget” → H4-10; “Add an expense from before the trip” → CT2; “Delete trip” → H4-7
- Canvas note: ✦ Changed (15 Dec): “Set a budget” is now “Change the budget”.

### H4-7 · redesigned
- Board: `docs/design/boards/H4-7.png`
- Title: H4-7 · Delete trip?  (copy of J21)
- Route: /expenses/trips/[id]
- Taps: “Delete trip” → H1-2; “Keep it” → H3-5
- Canvas note: ✓ Audit fix: money goes to Emergency savings (was "Savings fund").
- Canvas note: ✦ Changed (15 Dec): copy says the money left in the trip's pot goes to Emergency savings.

### H4-8 · redesigned
- Board: `docs/design/boards/H4-8.png`
- Title: H4-8 · Leftover cash: “What happened to it?”, Confirm + Decide later
- Route: /expenses/trips/[id]
- Taps: “Confirm” → H4-3c; “Decide later” → H4-2
- Canvas note: ✓ Audit fix: field corners 12px; "Pounds you got back" hidden while "Keep it" is picked.
- Canvas note: ✦ Changed (15 Dec, leftover standard): one card: amount, NT$ line, “What happened to it?” with I still have it / I changed it back / I spent it (no Suggested: it asks what already happened), Confirm + Decide later (the button stays in the question’s past tense). Pounds first.
- Canvas note: ★ NEW SCREEN: was missing, now designed

### H4-3c · NEW
- Board: `docs/design/boards/H4-3c.png`
- Title: H4-3c · ★ NEW SCREEN · Cash kept: H4-3 with two green lines, left over moved and £30.35 cash kept, + toast (from LX8)
- Route: /expenses/trips/[id]
- Taps: “Summary” → H4-3; “Expenses” → H3-11
- Canvas note: ★ NEW SCREEN (15 Dec): from the LX exploration

### H4-5b · NEW
- Board: `docs/design/boards/H4-5b.png`
- Title: H4-5b · ★ NEW SCREEN · Taiwan, coming back later: H4-5 rows for the left over and the cash (from LX9)
- Route: /expenses/trips/[id]
- Taps: “Summary” → H4-3; “Expenses” → H3-11
- Canvas note: ★ NEW SCREEN (15 Dec): from the LX exploration

### H4-9 · NEW
- Board: `docs/design/boards/H4-9.png`
- Title: H4-9 · ★ NEW SCREEN · EMPTY STATE · No past trips yet
- Route: /expenses/trips/[id]
- Taps: “Add a trip” → H1-3; “🇹🇼 Taiwan Day 10 of 43 · £312.40 spent £23.17 today” → H3-5; “🇯🇵 Japan 4–18 Apr · saved £800 of £2,000 In 112 days” → H2-2
- Canvas note: ✓ Audit fix: trip rows match H1-2; date ranges written "4–18 Apr" / "4 Dec – 15 Jan".
- Canvas note: ✦ Changed (15 Dec): restyled to match the Trips list (H1-2): section headings outside the cards, “Add a trip” beside Now.
- Canvas note: ★ NEW SCREEN: was missing, now designed

### H4-6b · NEW
- Board: `docs/design/boards/H4-6b.png`
- Title: H4-6b · ★ NEW SCREEN · Japan: trip ⋯ menu
- Route: /expenses/trips/[id]
- Taps: “Summary” → H4-6b; “Done” → H3-6; “Edit name and dates” → H4-10b; “Change the budget” → H4-10b; “Add an expense from before the trip” → CT2j; “Delete trip” → H4-7
- Canvas note: ★ NEW SCREEN: was missing, now designed

### H4-10 · redesigned
- Board: `docs/design/boards/H4-10.png`
- Title: H4-10 · Edit trip: Taiwan
- Route: /expenses/trips/[id]
- Taps: “Flights Paid from the pot before you left £700 ✓ Paid” → H1-12; “Stay Paid from the pot before you left £600 ✓ Paid” → H1-12; “Add a cost” → H1-11; “Save changes” → H3-5
- Canvas note: ✦ Changed (15 Dec): budget switch reads “On” and the total is “Saved in the trip's pot before you left”, since Taiwan's pot was set up with the trip.
- Canvas note: ★ NEW SCREEN: was missing, now designed

### H4-10b · NEW
- Board: `docs/design/boards/H4-10b.png`
- Title: H4-10b · ★ NEW SCREEN · Edit trip: Japan
- Route: /expenses/trips/[id]
- Taps: “Flights Booked and paid £500 Booked ✓” → H1-12; “Add a cost” → H1-11; “Save changes” → H3-6
- Canvas note: ★ NEW SCREEN: was missing, now designed


## H5 · Trips: the spending chart for any length (example trips to show the chart, not in this user's Trips list)

### H5-1 · redesigned
- Board: `docs/design/boards/H5-1.png`
- Title: H5-1 · Long trip: one bar per week  (copy of ChartWeeks)
- Route: /expenses/trips/[id]
- Taps: 
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Trips longer than 6 weeks show one bar per week. Each bar is that week's average per day, so the short first and last weeks (4 and 3 days) aren't unfairly small.
- Canvas note: ✓ Audit fix: date ranges written "4–18 Apr" / "4 Dec – 15 Jan".

### H5-2 · redesigned
- Board: `docs/design/boards/H5-2.png`
- Title: H5-2 · Tap a week: its days  (copy of ChartWeek)
- Route: /expenses/trips/[id]
- Taps: “Done” → H5-1; “See this week's expenses” → H3-11
- Canvas note: ✓ Audit fix: date ranges written "4–18 Apr" / "4 Dec – 15 Jan".

### H5-3 · redesigned
- Board: `docs/design/boards/H5-3.png`
- Title: H5-3 · During a long trip  (copy of ChartWeeksDuring)
- Route: /expenses/trips/[id]
- Taps: 
- Canvas note: ✓ Audit fix: date ranges written "4–18 Apr" / "4 Dec – 15 Jan".

### H5-4 · redesigned
- Board: `docs/design/boards/H5-4.png`
- Title: H5-4 · Very long trip: one bar per month  (copy of ChartMonths)
- Route: /expenses/trips/[id]
- Taps: 
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Trips longer than about 4 months show one bar per month.

### H5-5 · redesigned
- Board: `docs/design/boards/H5-5.png`
- Title: H5-5 · Short trip  (copy of ChartShort)
- Route: /expenses/trips/[id]
- Taps: 
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Short trips keep bars at a fixed width, centred, so two days don't stretch across the whole card.
- Canvas note: ✓ Audit fix: date ranges written "4–18 Apr" / "4 Dec – 15 Jan".

### H5-6 · redesigned
- Board: `docs/design/boards/H5-6.png`
- Title: H5-6 · One huge day, empty days, a refund  (copy of ChartOutlier)
- Route: /expenses/trips/[id]
- Taps: 
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN One very big day would squash the rest flat, so the scale stops at about 3× the average. That bar gets a break mark and its amount on top. Days with £0 get a stub, so they read as nothing spent, not missing.
- Canvas note: ✓ Audit fix: Bali moved to July 2026 (overlapped Paris); date ranges written "4–18 Apr" / "4 Dec – 15 Jan".
- Canvas note: ✓ Fixed (15 Dec): Settings says 7 recurring payments, the active ones on E2 (Disney+ is paused). Trips stays at 5, matching the Trips list: the H5 trips are examples for the chart, now labelled that way in the H5 title.
- Canvas note: ✓ Fixed (15 Dec): Settings › Budget dates opens its own screen (I6).


## I · Settings

### I1 · NEW
- Board: `docs/design/boards/I1.png`
- Title: I1 · ★ NEW SCREEN · Settings
- Route: /settings
- Taps: “Budget dates When each budget starts 24th” → I6; “Language and currency English · £ Pound” → I2; “Appearance Light or dark System” → I8; “Recurring payments Bills and subscriptions 7” → E2; “Trips Spending while you're away 5” → H1-2; “Account Email, download your data, delete” → I3; “Privacy What we keep and what Claude reads” → I4; “Help and feedback How things work, tell us what you think” → I5; “Sign out” → A1; “Expenses” → B1; “Budget” → D1
- Canvas note: ✓ Audit fix: bottom nav now matches every screen (gear icon for Settings); frame made taller so the nav covers nothing; title at the same height as the other tabs.
- Canvas note: ✦ Changed (15 Dec): Recurring payments count is 7 (was 6), matching E2.
- Canvas note: ★ NEW SCREEN: was missing, now designed
- Canvas note: ✦ Changed (15 Dec): Appearance row (System) under Language and currency, opens I8.

### I2 · NEW
- Board: `docs/design/boards/I2.png`
- Title: I2 · ★ NEW SCREEN · Language and currency
- Route: /settings (Language and currency)
- Taps: “Home currency £ Pound sterling” → PK2
- Canvas note: ★ NEW SCREEN: was missing, now designed

### I3 · NEW
- Board: `docs/design/boards/I3.png`
- Title: I3 · ★ NEW SCREEN · Account: export and delete
- Route: /settings (Account)
- Taps: 
- Canvas note: ✓ Audit fix: field corners 12px.
- Canvas note: ★ NEW SCREEN: was missing, now designed

### I4 · NEW
- Board: `docs/design/boards/I4.png`
- Title: I4 · ★ NEW SCREEN · Privacy
- Route: /privacy
- Taps: 
- Canvas note: ★ NEW SCREEN: was missing, now designed

### I5 · NEW
- Board: `docs/design/boards/I5.png`
- Title: I5 · ★ NEW SCREEN · Help and feedback
- Route: /settings/feedback
- Taps: “Send” → I1
- Canvas note: ✓ Audit fix: wide button 52px tall; field corners 12px.
- Canvas note: ★ NEW SCREEN: was missing, now designed

### I6 · NEW
- Board: `docs/design/boards/I6.png`
- Title: I6 · ★ NEW SCREEN · Settings: budget dates
- Route: /settings (Budget dates)
- Taps: “Save” → I1
- Canvas note: ♻ Reused (15 Dec): option cards from D9, the switch row from H1-9 (Set a budget), the row and arrow from H1-10 (Dates), the info box from C10.
- Canvas note: ★ NEW SCREEN: was missing, now designed

### I8 · NEW
- Board: `docs/design/boards/I8.png`
- Title: I8 · ★ NEW SCREEN · Appearance: System (default) / Light / Dark, on the list picker (PK2)
- Route: /settings (Appearance) — ThemeChooser
- Canvas note: ✓ Flow audit (15 Dec, after tonight’s changes). Fixed: 24 near-duplicate colours merged into the tokens on DS1 across 69 screens (amber, green, purple and red tints and inks, greys, the Transport pair); one fill grey for buttons and chips; weight 700 → 600 everywhere; field corners 8 → 12 (C14, CT14); 36px → 34 (G6); “Health” → “Health and fitness” (C14, C15); F1’s fund total in its data fixed to £2,000. Wired: H2-1 Add a cost and Set a budget, H3-5 Add a cost, H4-6 and H4-6b “Add an expense from before the trip” (to CT2 and CT2j), H5-2 “See this week’s expenses”. Checked: all 155 boards render with no errors, no broken links, and every screen can be reached from Sign in or Jump to a moment.
- Canvas note: ★ NEW SCREEN (15 Dec): Appearance, opened from the new Settings row on I1. System follows the phone; Light and Dark stay put.


## DS · Design system (15 Dec): foundations, controls, building blocks and screen patterns. Every block links to the screens that use it; build from these.

### DS1 · reference
- Board: `docs/design/boards/DS1.png`
- Title: DS1 · Foundations: colour, type, radius, shadow, money and words
- Route: design system reference
- Taps: “C12” → C12; “C2” → C2; “C3” → C3; “C7” → C7; “C8” → C8; “C9” → C9; “CT12” → CT12; “CT2” → CT2; “CT2j” → CT2j; “D13” → D13; “D8” → D8; “D9” → D9; “D9d” → D9d; “D9s” → D9s; “A4” → A4; “B1” → B1; “B13” → B13; “B2” → B2; “B3” → B3; “B4” → B4; “B6” → B6; “C1” → C1; “CT1” → CT1; “D1” → D1; “D10” → D10; “D11” → D11; “D1b” → D1b; “B7a” → B7a; “F1” → F1; “A3” → A3; “B11” → B11; “B12” → B12; “B5” → B5; “B7” → B7; “B7b” → B7b; “C13” → C13; “CT13” → CT13; “H3-5” → H3-5; “H4-2” → H4-2

### DS2 · reference
- Board: `docs/design/boards/DS2.png`
- Title: DS2 · Actions and controls: buttons, icon buttons, segmented, pills, switch, radio, checkbox
- Route: design system reference
- Taps: “A2” → A2; “A3” → A3; “A3b” → A3b; “B10” → B10; “C11” → C11; “C13” → C13; “C14” → C14; “C16” → C16; “C17” → C17; “CT11” → CT11; “CT13” → CT13; “CT14” → CT14; “D10” → D10; “D13” → D13; “B11” → B11; “A4” → A4; “D11” → D11; “B1” → B1; “B13” → B13; “B2” → B2; “B3” → B3; “B4” → B4; “B6” → B6; “B7” → B7; “B7a” → B7a; “B7b” → B7b; “B8” → B8; “B9” → B9; “C1” → C1; “B12” → B12; “B5” → B5; “C12” → C12; “CT12” → CT12; “H3-16” → H3-16; “H1-13” → H1-13; “E1” → E1; “H1-10” → H1-10; “H1-11” → H1-11; “H1-12” → H1-12; “H1-3” → H1-3; “H1-4” → H1-4; “H1-5” → H1-5; “H1-6” → H1-6; “H1-7” → H1-7; “H1-8” → H1-8; “H1-9” → H1-9; “H3-15” → H3-15; “H4-10” → H4-10; “H4-10b” → H4-10b; “D1” → D1; “D12” → D12; “D1b” → D1b; “D1c” → D1c; “D2” → D2; “D3” → D3; “D9” → D9; “D9b-tip” → D9b-tip

### DS3 · reference
- Board: `docs/design/boards/DS3.png`
- Title: DS3 · Cards, rows and feedback: summary card, option row, list row, picker, input, bars, tips, toast
- Route: design system reference
- Taps: “A4” → A4; “B1” → B1; “B13” → B13; “B2” → B2; “B3” → B3; “B4” → B4; “B6” → B6; “C1” → C1; “CT1” → CT1; “D1” → D1; “D10” → D10; “D11” → D11; “D13” → D13; “D1b” → D1b; “D1i” → D1i; “D1c” → D1c; “D2” → D2; “E4” → E4; “D9” → D9; “D9s” → D9s; “H4-2” → H4-2; “H4-8” → H4-8; “D9c” → D9c; “D9r” → D9r; “D8” → D8; “H4-3” → H4-3; “H4-3c” → H4-3c; “H4-5” → H4-5; “H4-5b” → H4-5b; “D1t” → D1t; “A3” → A3; “B5” → B5; “B7” → B7; “B7a” → B7a; “B7b” → B7b; “B8” → B8; “B9” → B9; “C16” → C16; “D3” → D3; “H3-11” → H3-11; “H3-11b” → H3-11b; “B1s” → B1s; “H3-11s” → H3-11s; “A2” → A2; “A3b” → A3b; “B10” → B10; “C13” → C13; “C14” → C14; “C2” → C2; “C3” → C3; “C7” → C7; “C8” → C8; “C9” → C9; “CT13” → CT13; “CT14” → CT14; “CT2” → CT2; “CT2j” → CT2j; “CT12” → CT12; “C12” → C12; “D12” → D12; “F1” → F1; “F2” → F2; “G1” → G1; “G2” → G2; “G6” → G6; “H2-2” → H2-2; “H3-16” → H3-16; “H3-17” → H3-17; “H3-19” → H3-19; “C17” → C17

### DS4 · reference
- Board: `docs/design/boards/DS4.png`
- Title: DS4 · Navigation and screen patterns: nav, headers, sheet, the seven screen types
- Route: design system reference
- Taps: “A4” → A4; “B1” → B1; “B11” → B11; “B13” → B13; “B2” → B2; “B3” → B3; “B4” → B4; “B5” → B5; “B6” → B6; “B7” → B7; “B7a” → B7a; “B7b” → B7b; “B8” → B8; “B9” → B9; “A2” → A2; “A3” → A3; “A3b” → A3b; “B10” → B10; “B12” → B12; “C11” → C11; “C12” → C12; “C13” → C13; “C14” → C14; “C16” → C16; “C17” → C17; “CT11” → CT11; “CT12” → CT12; “C2” → C2; “C3” → C3; “C7” → C7; “C8” → C8; “C9” → C9; “CT14” → CT14; “CT2” → CT2; “PK1” → PK1; “PK2” → PK2; “D1” → D1; “F1” → F1; “G1” → G1; “I1” → I1; “D3” → D3; “E7” → E7; “F3” → F3; “G2” → G2; “CT2j” → CT2j; “E8” → E8; “H4-10” → H4-10; “D9” → D9; “H4-2” → H4-2; “H4-8” → H4-8; “D13” → D13; “D9d” → D9d; “F6b” → F6b; “H3-5” → H3-5; “H2-1” → H2-1; “H3-11” → H3-11; “B1s” → B1s; “CT13” → CT13; “H3-11s” → H3-11s; “D11” → D11; “F7” → F7; “H1-1” → H1-1
- Canvas note: ✦ Changed (15 Dec, option D): borders split by need on 76 screens. Strong #8A8C99 only on empty fields, pickers and checkboxes; pills and choice boxes #C9CBD6; calendar days and card outlines back to #DEDFE7. DS1–DS3, DS7 and the dark screens updated. Empty radio ring #C9CBD6 → #8A8C99 (RX2, 3.3:1) on every list picker and option row.

### PK1 · NEW
- Board: `docs/design/boards/PK1.png`
- Title: PK1 · ★ NEW SCREEN · Date picker sheet: every Date, Next payday and Next payment row opens it
- Route: shared date picker sheet
- Canvas note: ✦ New (15 Dec): one date sheet for the whole app, built from the bottom sheet (DS4), pills (DS2) and the primary button. Today has a ring; the picked day is filled. Today and Yesterday as quick picks. Done goes back to where you came from.

### PK2 · NEW
- Board: `docs/design/boards/PK2.png`
- Title: PK2 · ★ NEW SCREEN · TEMPLATE · List picker sheet: every “pick one” row opens it (example: Paid from)
- Route: shared list picker sheet
- Canvas note: ℹ TEMPLATE (15 Dec): same sheet, other options. Paid from: Spending money, Taiwan trip, Japan trip, Emergency savings, Investment. Paid with: Card, Cash. Trip: 🇹🇼 Taiwan, Not in a trip. How often: Every week, Every 2 weeks, Every month, Every 3 months, Every year. Category: the 7 categories. Pays off a debt: No, or one of your debts. Home currency: £ Pound sterling and others. Import columns (C16): the columns found in the file.

### DS8 · reference
- Board: `docs/design/boards/DS8.png`
- Title: DS8 · Rules (15 Dec): every product, money, design, copy and process rule, numbered R1–R108
- Route: design system reference
- Taps: “C13” → C13; “CT13” → CT13; “H3-12” → H3-12; “H3-13” → H3-13; “H3-14” → H3-14; “D1” → D1; “D1t” → D1t; “D2” → D2; “D1b” → D1b; “D1c” → D1c; “E4” → E4; “D1i” → D1i; “D4” → D4; “D7” → D7; “D8” → D8; “F1” → F1; “F6” → F6; “A3b” → A3b; “I6” → I6; “E1” → E1; “D13” → D13; “D10” → D10; “D3” → D3; “E7” → E7; “F3” → F3; “D3e” → D3e; “D9” → D9; “D9s” → D9s; “H4-2” → H4-2; “H4-8” → H4-8; “D9c” → D9c; “H4-3c” → H4-3c; “D9r” → D9r; “H4-5b” → H4-5b; “H2-1” → H2-1; “H3-5” → H3-5; “H4-1” → H4-1; “H4-4” → H4-4; “H4-10” → H4-10; “CT12” → CT12; “CT2” → CT2; “H3-11s” → H3-11s; “C2” → C2; “C9” → C9; “CT1” → CT1; “CT6” → CT6; “H2-4” → H2-4; “CT2j” → CT2j; “H3-1” → H3-1; “H3-2” → H3-2; “H3-3” → H3-3; “H1-4” → H1-4; “H1-7” → H1-7; “H5-1” → H5-1; “H5-6” → H5-6; “B1” → B1; “E2” → E2; “E5” → E5; “E8” → E8; “E6” → E6; “E6y” → E6y; “E6n” → E6n; “E3” → E3; “C1” → C1; “B10” → B10; “C7” → C7; “C4” → C4; “C6” → C6; “CT4” → CT4; “H3-11” → H3-11; “H3-11b” → H3-11b; “C10” → C10; “C14” → C14; “C12” → C12; “C11” → C11; “B1s” → B1s; “CT11” → CT11; “C17” → C17; “F2” → F2; “F6b” → F6b; “D9d” → D9d; “H2-2” → H2-2; “H2-3” → H2-3; “C10b” → C10b; “G1” → G1; “G6” → G6; “I1” → I1; “I8” → I8; “I3” → I3; “I5” → I5; “C16” → C16; “DS4” → DS4; “H3-10” → H3-10; “PK1” → PK1; “PK2” → PK2; “DS7” → DS7; “DS5” → DS5

### DS9 · reference
- Board: `docs/design/boards/DS9.png`
- Title: DS9 · Flows & triggers (15 Dec): date and event triggers, and each flow step by step
- Route: design system reference
- Taps: “D1b” → D1b; “D9” → D9; “D9c” → D9c; “D8” → D8; “D1c” → D1c; “D10” → D10; “D13” → D13; “B1” → B1; “B3” → B3; “D1” → D1; “E6” → E6; “E6y” → E6y; “E6n” → E6n; “E3” → E3; “E4” → E4; “H3-4” → H3-4; “H1-3” → H1-3; “H3-1” → H3-1; “H3-2” → H3-2; “H3-3” → H3-3; “CT1” → CT1; “H3-19” → H3-19; “H3-9” → H3-9; “H3-10” → H3-10; “C10” → C10; “H2-3” → H2-3; “C10b” → C10b; “H4-1” → H4-1; “H4-2” → H4-2; “H4-4” → H4-4; “H4-3” → H4-3; “H4-5” → H4-5; “H4-8” → H4-8; “H4-3c” → H4-3c; “C17” → C17; “C11” → C11; “C2” → C2; “A4” → A4; “B11” → B11; “B12” → B12; “B13” → B13; “D11” → D11; “D12” → D12; “E5” → E5; “F7” → F7; “G6” → G6; “H1-1” → H1-1; “H2-4” → H2-4; “H4-9” → H4-9; “A1” → A1; “A2” → A2; “PK1” → PK1; “A3” → A3; “D4” → D4; “A3b” → A3b; “C1” → C1; “I1” → I1; “B2” → B2; “B6” → B6; “B7” → B7; “B7a” → B7a; “B8” → B8; “B9” → B9; “B5” → B5; “B10” → B10; “H1-2” → H1-2; “C16” → C16; “C3” → C3; “C4” → C4; “C5” → C5; “C6” → C6; “C7” → C7; “C8” → C8; “C9” → C9; “F4” → F4; “C12” → C12; “C13” → C13; “C14” → C14; “B1s” → B1s; “PK2” → PK2; “CT2” → CT2; “CT4” → CT4; “CT6” → CT6; “H3-11” → H3-11; “CT11” → CT11; “CT12” → CT12; “CT13” → CT13; “CT14” → CT14; “H3-11s” → H3-11s; “CT2j” → CT2j; “H3-11b” → H3-11b; “D1t” → D1t; “D1i” → D1i; “E1” → E1; “D3” → D3; “D3e” → D3e; “D2” → D2; “D7” → D7; “D5” → D5; “D6” → D6; “F1” → F1; “G1” → G1; “D9s” → D9s; “D9d” → D9d; “D9r” → D9r; “E2” → E2; “E7” → E7; “E8” → E8; “H3-5” → H3-5; “H2-2” → H2-2; “F6” → F6; “F6b” → F6b; “F3” → F3; “F2” → F2; “G3” → G3; “G4” → G4; “G5” → G5; “G2” → G2; “H1-4” → H1-4; “H1-5” → H1-5; “H1-6” → H1-6; “H1-7” → H1-7; “H1-8” → H1-8; “H3-15” → H3-15; “H1-9” → H1-9; “H1-10” → H1-10; “H1-11” → H1-11; “H1-12” → H1-12; “H1-13” → H1-13; “H2-1” → H2-1; “H3-13” → H3-13; “H3-14” → H3-14; “H4-10” → H4-10; “H4-6” → H4-6; “H3-12” → H3-12; “H3-6” → H3-6; “H3-7” → H3-7; “H3-8” → H3-8; “H3-16” → H3-16; “H3-18” → H3-18; “H3-17” → H3-17; “H3-5n” → H3-5n; “H5-1” → H5-1; “H5-6” → H5-6; “H5-2” → H5-2; “H4-5b” → H4-5b; “H4-6b” → H4-6b; “H4-10b” → H4-10b; “H4-7” → H4-7; “I6” → I6; “I2” → I2; “I8” → I8; “I3” → I3; “I4” → I4; “I5” → I5

### MX7 · reference
- Board: `docs/design/boards/MX7.png`
- Title: MX7 · Selected tab motion (decided 16 Dec): slide, pop and press
- Route: — (the bottom nav on every tab screen)
- Taps: tap the tabs on the board to see the motion
- Canvas note: ✓ Decided 16 Dec (R80): the tint pill slides (0.28 s, ease-out), the filled icon pops in (to 115%, then settles, 0.32 s), a tab shrinks to 96% while pressed; none of it with reduced motion.

### SL1 · NEW
- Board: `docs/design/boards/SL1.png`
- Title: SL1 · ★ NEW SCREEN · Skeleton: Expenses loading
- Route: /expenses loading (loading.tsx)
- Taps: “Trips” → H1-2; “Analytics” → B7; “Budget” → D1; “Settings” → I1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Decided: the header loses its unlabelled recurring icon. The way in is See all in the Coming up header, the same pattern as other sections. The total left to pay sits under the title, so the list has no summary row repeating it.
- Canvas note: ✓ Decided (15 Dec): skeleton loaders (DS3 “Skeleton loader”). 1) Only data is a skeleton: titles, tabs, card titles, the nav and + are real from the first frame, so nothing jumps when data arrives. 2) Bones have the exact shape of what replaces them: 40 icon circles, 64/72 rows, the 34 amount, the 8 bar, calendar cells. 3) Colour is the Fill token (#EDEDF3 light, #2A2B35 dark) with a slow sweep; no sweep when the phone asks for reduced motion. 4) Shown only after 300 ms, so a fast load doesn’t flash; replaced all at once, not piece by piece. 5) Screen readers hear “Loading” once (aria-busy), not every bone. 6) Never on a form or sheet the user opened to type into, and never for an action (Save uses the button’s own spinner).

### SL2 · NEW
- Board: `docs/design/boards/SL2.png`
- Title: SL2 · ★ NEW SCREEN · Skeleton: Budget loading
- Route: /budget loading (loading.tsx)
- Taps: “Saving” → F1; “Debts” → G1; “Expenses” → B1; “Settings” → I1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Second way in: the Left to spend card ends with what is left to pay this budget; tapping it opens the same Recurring payments screen. Same numbers as the calendar.

### SL3 · NEW
- Board: `docs/design/boards/SL3.png`
- Title: SL3 · ★ NEW SCREEN · Skeleton: a trip loading
- Route: /expenses/trips/[id] loading (loading.tsx)
- Taps: “Summary” → H3-5; “Expenses” → H3-11

### DS5 · reference
- Board: `docs/design/boards/DS5.png`
- Title: DS5 · Change log (15 Dec): everything updated tonight, linked
- Route: design system reference
- Taps: “D9” → D9; “D9s” → D9s; “D9c” → D9c; “D9r” → D9r; “D1b” → D1b; “D8” → D8; “D1c” → D1c; “H4-2” → H4-2; “H4-8” → H4-8; “H4-3c” → H4-3c; “H4-5b” → H4-5b; “D3” → D3; “D3e” → D3e; “D1” → D1; “D1i” → D1i; “D2” → D2; “E4” → E4; “I1” → I1; “I8” → I8; “D1t” → D1t; “B1” → B1; “F6” → F6; “F6b” → F6b; “D9d” → D9d; “C2” → C2; “C11” → C11; “C13” → C13; “CT1” → CT1; “CT2” → CT2; “CT13” → CT13; “CT2j” → CT2j; “H2-4” → H2-4; “CT11” → CT11; “CT12” → CT12; “B1s” → B1s; “H3-11s” → H3-11s; “H3-11” → H3-11; “H3-5” → H3-5; “H4-10” → H4-10; “H4-1” → H4-1; “H4-3” → H4-3; “H4-4” → H4-4; “E7” → E7; “F3” → F3; “Moments” → Moments; “PK1” → PK1; “PK2” → PK2; “H3-12” → H3-12; “H2-1” → H2-1; “H4-6b” → H4-6b; “H3-16” → H3-16; “H3-11b” → H3-11b; “H5-2” → H5-2; “I3” → I3; “I4” → I4; “I5” → I5; “C16” → C16; “E6” → E6; “E6y” → E6y; “E6n” → E6n; “DS8” → DS8; “DS9” → DS9; “DS1” → DS1; “DS2” → DS2; “D9b-tip” → D9b-tip; “C4” → C4; “E8” → E8; “DS3” → DS3; “C14” → C14; “DS4” → DS4; “C9” → C9; “D13” → D13; “F1” → F1; “B5” → B5; “E1” → E1; “D4” → D4; “D10” → D10; “B11” → B11; “H1-10” → H1-10; “DS7” → DS7; “DK-B1” → DK-B1; “DK-D9” → DK-D9; “DK-C2” → DK-C2; “B7” → B7; “I2” → I2

### DS6 · reference
- Board: `docs/design/boards/DS6.png`
- Title: DS6 · To align: near-duplicate components to choose between (flagged, not changed)
- Route: design system reference
- Taps: “B1” → B1; “D13” → D13; “F6b” → F6b; “H4-10” → H4-10; “H3-5” → H3-5; “D3” → D3; “C13” → C13; “A4” → A4; “B11” → B11; “B12” → B12; “D11” → D11; “D12” → D12; “C2” → C2; “D4” → D4; “D5” → D5; “B7a” → B7a; “D1” → D1; “B5” → B5; “D9” → D9; “F1” → F1; “H3-11” → H3-11; “B7b” → B7b; “CT13” → CT13; “H3-16” → H3-16; “E1” → E1; “D10” → D10; “F3” → F3; “A2” → A2; “H1-10” → H1-10; “B7” → B7; “C17” → C17


## DK · Dark mode (decided 15 Dec): 20 screens shown in dark; the rest follow the same tokens

### DS7 · reference
- Board: `docs/design/boards/DS7.png`
- Title: DS7 · Dark mode (decided 15 Dec): tokens, contrast checks and accessibility
- Route: design system reference
- Taps: “DK-B1” → DK-B1; “DK-PK1” → DK-PK1; “DK-D1t” → DK-D1t; “I8” → I8; “DK-D9” → DK-D9; “DK-C2” → DK-C2; “DK-H4-8” → DK-H4-8; “DK-D1b” → DK-D1b; “DK-C13” → DK-C13; “DK-D1” → DK-D1; “DK-F1” → DK-F1
- Canvas note: ℹ How this was made: every colour on these 20 screens was swapped by role using DS7’s tokens (backgrounds, text, borders, shadows, icon strokes and the colours set in code), so the same converter can produce all 170 screens. Yellow design notes stay light on purpose: they aren’t part of the app.
- Canvas note: ✦ Changed (15 Dec): light-mode contrast fixed on 103 screens. Ink 3 #9A9CA8 → #6E7080 (text and chevrons, 4.9:1); field, picker, pill and choice-box borders #DEDFE7 → #8A8C99 (3.3:1). Dividers unchanged. DS1, DS2, DS3 and DS7 updated.

### DK-A1 · reference
- Board: `docs/design/boards/DK-A1.png`
- Title: DK-A1 · Dark · ★ NEW SCREEN · Sign in
- Route: dark version of A1
- Taps: “Continue with Google” → A2

### DK-B1 · reference
- Board: `docs/design/boards/DK-B1.png`
- Title: DK-B1 · Dark · Expenses home: labelled Trips button, amount grid, Coming up  (copy of Rec1a)
- Route: dark version of B1
- Taps: “Trips” → H1-2; “Analytics” → B7; “24 Nov – 23 Dec” → B6; “24 £42” → B2; “25 £12” → B2; “26” → B13; “27 £86” → B2; “28 £23” → B2; “29” → B13; “30 £16” → B2; “1 Dec £950” → B2; “2 £31” → B2; “3” → B13; “4 £65” → B2; “5 £32” → B2; “6 £128” → B2; “7 £18” → B2; “8 £10” → B2; “9 £54” → B2; “10 £12” → B2; “11” → B13; “12 £42” → B2; “14” → B3; “15 £12” → B3; “16” → B3; “17” → B3; “18 £35” → B3; “19” → B3; “20 £11” → B3; “21” → B3; “22 £25” → B3; “23 £40” → B3; “See all” → B5; “Pret A Manger Eating out & Socialising £6.40 Card” → DK-B10; “Sainsbury's Grocery £41.80 Card” → DK-B10; “Waitrose Grocery £12.50 Card” → DK-B10; “Uniqlo Shopping £54.30 Card” → DK-B10; “Costa Coffee Eating out & Socialising £9.60 Card” → DK-B10; “TfL Transport £18.00 Card” → DK-B10; “See all” → DK-E1; “Spotify Due Tue 15 Dec £11.99” → E7; “Gym Due Fri 18 Dec £35.00” → E7; “Netflix Due Sun 20 Dec £10.99” → E7; “Phone Due Tue 22 Dec £25.00” → E7; “Clearpay · Zara Due Wed 23 Dec £40.00” → E7; “Budget” → DK-D1; “Settings” → DK-I1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Decided: the header loses its unlabelled recurring icon. The way in is See all in the Coming up header, the same pattern as other sections. The total left to pay sits under the title, so the list has no summary row repeating it.

### DK-B1s · reference
- Board: `docs/design/boards/DK-B1s.png`
- Title: DK-B1s · Dark · ★ NEW SCREEN · Saved by voice at home: back on Expenses (B1) with the saved toast (replaces C15) · ♻ co
- Route: dark version of B1s
- Taps: “Trips” → H1-2; “Analytics” → B7; “24 Nov – 23 Dec” → B6; “24 £42” → B2; “25 £12” → B2; “26” → B13; “27 £86” → B2; “28 £23” → B2; “29” → B13; “30 £16” → B2; “1 Dec £950” → B2; “2 £31” → B2; “3” → B13; “4 £65” → B2; “5 £32” → B2; “6 £128” → B2; “7 £18” → B2; “8 £10” → B2; “9 £54” → B2; “10 £12” → B2; “11” → B13; “12 £137” → B2; “14” → B3; “15 £12” → B3; “16” → B3; “17” → B3; “18 £35” → B3; “19” → B3; “20 £11” → B3; “21” → B3; “22 £25” → B3; “23 £40” → B3; “See all” → B5; “Pret A Manger Eating out & Socialising £6.40 Card” → DK-B10; “Tesco Grocery £34.20 Card” → DK-B10; “Pret Eating out & Socialising £6.95 Card” → DK-B10; “Uber home Transport £14.20 Card” → DK-B10; “Cinema Eating out & Socialising £24.00 Card” → DK-B10; “Popcorn Eating out & Socialising £6.50 Card” → DK-B10; “Boots Health and fitness £8.99 Card” → DK-B10; “Sainsbury's Grocery £41.80 Card” → DK-B10; “Waitrose Grocery £12.50 Card” → DK-B10; “Uniqlo Shopping £54.30 Card” → DK-B10; “Costa Coffee Eating out & Socialising £9.60 Card” → DK-B10; “TfL Transport £18.00 Card” → DK-B10; “See all” → DK-E1; “Spotify Due Tue 15 Dec £11.99” → E7; “Gym Due Fri 18 Dec £35.00” → E7; “Netflix Due Sun 20 Dec £10.99” → E7; “Phone Due Tue 22 Dec £25.00” → E7; “Clearpay · Zara Due Wed 23 Dec £40.00” → E7; “Budget” → DK-D1; “Settings” → DK-I1; “Undo” → DK-C13
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Decided: the header loses its unlabelled recurring icon. The way in is See all in the Coming up header, the same pattern as other sections. The total left to pay sits under the title, so the list has no summary row repeating it.

### DK-B10 · reference
- Board: `docs/design/boards/DK-B10.png`
- Title: DK-B10 · Dark · ★ NEW SCREEN · Tap an expense: view and edit it
- Route: dark version of B10
- Taps: “Date Thu 10 Dec” → DK-PK1; “Paid from Spending money” → PK2; “Delete” → DK-B1; “Save” → DK-B1

### DK-C2 · reference
- Board: `docs/design/boards/DK-C2.png`
- Title: DK-C2 · Dark · Add manually: expense  (copy of AddForm)
- Route: dark version of C2
- Taps: “Date Today, 13 Dec” → DK-PK1; “{{o.label}} {{o.value}}” → PK2; “{{saveLabel}}” → DK-B1

### DK-C13 · reference
- Board: `docs/design/boards/DK-C13.png`
- Title: DK-C13 · Dark · Check the entries (at home)
- Route: dark version of C13
- Taps: “Tap any row to change its name, amount, category or date” → C14; “{{saveLabel}}” → DK-B1s

### DK-CT13 · reference
- Board: `docs/design/boards/DK-CT13.png`
- Title: DK-CT13 · Dark · Check the entries: each row tagged 🇹🇼 Trip or At home; NT$ always goes to the trip
- Route: dark version of CT13
- Taps: “Tap a row to fix it. Tap 🇹🇼 Trip or At home to move it.” → CT14; “{{saveLabel}}” → H3-11s

### DK-PK1 · reference
- Board: `docs/design/boards/DK-PK1.png`
- Title: DK-PK1 · Dark · ★ NEW SCREEN · Date picker sheet: every Date, Next payday and Next payment row opens it
- Route: dark version of PK1

### DK-I1 · reference
- Board: `docs/design/boards/DK-I1.png`
- Title: DK-I1 · Dark · ★ NEW SCREEN · Settings
- Route: dark version of I1
- Taps: “Budget dates When each budget starts 24th” → I6; “Language and currency English · £ Pound” → I2; “Appearance Light or dark System” → I8; “Recurring payments Bills and subscriptions 7” → E2; “Trips Spending while you're away 5” → H1-2; “Account Email, download your data, delete” → I3; “Privacy What we keep and what Claude reads” → I4; “Help and feedback How things work, tell us what you think” → I5; “Sign out” → DK-A1; “Expenses” → DK-B1; “Budget” → DK-D1

### DK-D1 · reference
- Board: `docs/design/boards/DK-D1.png`
- Title: DK-D1 · Dark · Budget mid-month: one line “£203.09 a day · 11 days left”, “in bills” row; tap the bar → D1t
- Route: dark version of D1
- Taps: “Saving” → DK-F1; “Debts” → G1; “£189.86 a day · 11 days left” → D1i; “£122.98 in bills by 23 Dec 5 payments” → DK-E1; “Add category” → D4; “Housing £0.00 left £950 paid on 1 Dec” → DK-D3; “Grocery £87.57 left of £400” → DK-D3; “Eating out & Socialising £21.50 left of £160” → DK-D3; “Transport £58.00 left of £120” → DK-D3; “Shopping £65.70 left of £120” → DK-D3; “Health and fitness £40.00 left of £40 · nothing spent yet” → DK-D3; “Subscription £47.98 left £22.98 left to pay · Spotify, Netfl” → DK-D3; “Expenses” → DK-B1; “Settings” → DK-I1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Second way in: the Left to spend card ends with what is left to pay this budget; tapping it opens the same Recurring payments screen. Same numbers as the calendar.

### DK-D1t · reference
- Board: `docs/design/boards/DK-D1t.png`
- Title: DK-D1t · Dark · ★ NEW SCREEN · Budget: bar tapped shows a tooltip “£1,529.25 spent of £3,886.23” (from LX11b)
- Route: dark version of D1t
- Taps: “Saving” → DK-F1; “Debts” → G1; “£1,529.25 spent of £3,886.23” → DK-D1; “£189.86 a day · 11 days left” → D1i; “£122.98 in bills by 23 Dec 5 payments” → DK-E1; “Add category” → D4; “Housing £0.00 left £950 paid on 1 Dec” → DK-D3; “Grocery £87.57 left of £400” → DK-D3; “Eating out & Socialising £21.50 left of £160” → DK-D3; “Transport £58.00 left of £120” → DK-D3; “Shopping £65.70 left of £120” → DK-D3; “Health and fitness £40.00 left of £40 · nothing spent yet” → DK-D3; “Subscription £47.98 left £22.98 left to pay · Spotify, Netfl” → DK-D3; “Expenses” → DK-B1; “Settings” → DK-I1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Second way in: the Left to spend card ends with what is left to pay this budget; tapping it opens the same Recurring payments screen. Same numbers as the calendar.

### DK-D1b · reference
- Board: `docs/design/boards/DK-D1b.png`
- Title: DK-D1b · Dark · Payday: “Action required” pill on “Last budget ended”, Review opens D9
- Route: dark version of D1b
- Taps: “Saving” → DK-F1; “Debts” → G1; “Action required Last budget ended £373.83 left over Review” → DK-D9; “£86.03 a day · 31 days left” → D1i; “£1,072.98 in bills by 23 Jan 6 payments” → DK-E1; “Add category” → D4; “Housing £950.00 left of £950 · rent due 1 Jan” → DK-D3; “Grocery £400.00 left of £400” → DK-D3; “Eating out & Socialising £160.00 left of £160” → DK-D3; “Transport £120.00 left of £120” → DK-D3; “Shopping £120.00 left of £120” → DK-D3; “Health and fitness £40.00 left of £40” → DK-D3; “Subscription £60.00 left £60 to pay · Spotify, Netflix” → DK-D3; “Expenses” → DK-B1; “Settings” → DK-I1

### DK-D9 · reference
- Board: `docs/design/boards/DK-D9.png`
- Title: DK-D9 · Dark · Budget review: question card, “Where should the rest go?”, Carry over + Decide later
- Route: dark version of D9
- Taps: “Split it” → D9s; “Carry over £373.83” → D9c; “Decide later” → DK-D1b; “See all” → B7; “Use £180” → D8

### DK-D3 · reference
- Board: `docs/design/boards/DK-D3.png`
- Title: DK-D3 · Dark · ★ NEW SCREEN · Tap a category: its own screen · TEMPLATE: same layout for every row
- Route: dark version of D3
- Taps: “Add expense” → DK-C2; “See all 9 expenses” → D3e

### DK-E1 · reference
- Board: `docs/design/boards/DK-E1.png`
- Title: DK-E1 · Dark · Recurring payments: Upcoming  (copy of RecList)
- Route: dark version of E1
- Taps: “All” → E2; “Spotify Due Tue 15 Dec · every month £11.99” → E7; “Gym Due Fri 18 Dec · every month £35.00” → E7; “Netflix Due Sun 20 Dec · every month £10.99” → E7; “Phone Due Tue 22 Dec · every month £25.00” → E7; “Clearpay · Zara Due Wed 23 Dec · 2 of 4 left Pays off a debt” → E7; “Rent Due Fri 1 Jan · every month £950.00” → E7; “Spotify Due Fri 15 Jan · every month £11.99” → E7; “Rent Paid Tue 1 Dec ✓ £950.00” → E7
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN One screen, reached from both places. Upcoming answers "what is coming". A Clearpay row says which debt it pays off and links to it.

### DK-E6 · reference
- Board: `docs/design/boards/DK-E6.png`
- Title: DK-E6 · Dark · Two more ways in  (copy of Rec1g)
- Route: dark version of E6
- Taps: “Trips” → H1-2; “Yes, add it” → E6y; “No” → E6n; “See all expenses” → B5; “Budget” → DK-D1; “Settings” → DK-I1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Two more ways in that need no hunting: the app spots a payment that repeats and asks (it already does this for imports), and the Add form's Repeat row turns any expense into a recurring payment as you log it.

### DK-F1 · reference
- Board: `docs/design/boards/DK-F1.png`
- Title: DK-F1 · Dark · Saving tab: your funds  (copy of Funds)
- Route: dark version of F1
- Taps: “Spending” → DK-D1; “Debts” → G1; “Move” → F6; “Add fund” → F4; “All trips” → H1-2; “🇹🇼 Taiwan £1,617.60 left Spending now · day 10 of 43 £47 a d” → DK-H3-5; “🇯🇵 Japan £800.00 Saving · £800 of £2,000 in 112 days” → H2-2; “Expenses” → DK-B1; “Settings” → DK-I1

### DK-H3-5 · reference
- Board: `docs/design/boards/DK-H3-5.png`
- Title: DK-H3-5 · Dark · Taiwan with its pot: spending money left
- Route: dark version of H3-5
- Taps: “Summary” → DK-H3-5; “Expenses” → H3-11; “Add a cost” → H4-10; “Take out cash” → H3-14

### DK-H4-2 · reference
- Board: `docs/design/boards/DK-H4-2.png`
- Title: DK-H4-2 · Dark · Trip ended with money left: question card, “Where should the rest go?”, Move £158.20 + Decide later
- Route: dark version of H4-2
- Taps: “Expenses” → H3-11; “Move £158.20” → H4-3; “Decide later” → H1-2; “£30.35 cash still in your pocket NT$1,240 left over Decide” → DK-H4-8

### DK-H4-8 · reference
- Board: `docs/design/boards/DK-H4-8.png`
- Title: DK-H4-8 · Dark · Leftover cash: “What happened to it?”, Confirm + Decide later
- Route: dark version of H4-8
- Taps: “Confirm” → H4-3c; “Decide later” → DK-H4-2
