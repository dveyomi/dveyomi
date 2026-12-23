# Screen inventory (21 Dec 2026)

Every board on the design canvas, in flow order. Generated from the canvas files; the board images are in `docs/design/boards/<ID>.png` (390 px wide, Geist font, as the canvas renders them).

- **Kind:** `NEW` = no screen for it yet; `redesigned` = the screen exists but must be rebuilt to match; `reference` = design system or dark-mode reference; `do-not-build` = exploration, not chosen, or the canvas index.
- **Route:** as confirmed in the repo’s inventory up to Task 10; new boards (18–21 Dec) are a best guess, so confirm them in the task that builds them.
- **Taps** are the board’s links: tapping that text opens that board. Build the same navigation.
- **Design note** text explains behaviour; it is never built as UI (rule 1 in `docs/design-system-rules.md`).
- **Canvas notes** are the rules and reuse notes kept on the canvas (blue ℹ = rule or on purpose, teal = rule or reused part, purple = how a screen behaves). What changed and when is in `changes-2026-12-15.md` and `changes-2026-12-21.md`.


## 

### Moments · do-not-build
- Board: `docs/design/boards/Moments.png`
- Title: ★ JUMP TO A MOMENT · start any date- or event-based screen from here
- Route: — canvas index, do not build
- Taps: “Foundations: colour, type, money rules DS1” → DS1; “Actions and controls DS2” → DS2; “Cards, rows and feedback DS3” → DS3; “Navigation and screen patterns DS4” → DS4; “Change log, 15 Dec DS5” → DS5; “To align: near-duplicates DS6” → DS6; “Rules we agreed DS8” → DS8; “Flows and triggers DS9” → DS9; “Sign in A1” → A1; “Expenses home, 13 Dec B1” → B1; “Budget D1” → D1; “Taiwan trip, day 10 of 43 H3-5” → H3-5; “Add at home C2” → C2; “Add by voice at home C11” → C11; “Voice: nothing understood C17” → C17; “Saved by voice at home B1s” → B1s; “Import from a file C16” → C16; “Add on a trip CT1” → CT1; “Add by voice on a trip CT11” → CT11; “Saved by voice on a trip H3-11s” → H3-11s; “Japan cost before the trip CT2j” → CT2j; “Payday: the budget ended D1b” → D1b; “Budget review D9” → D9; “Split what’s left D9s” → D9s; “Review: just carried over D9c” → D9c; “Review: coming back later D9r” → D9r; “Budget: bar tapped D1t” → D1t; “New budget after the review D1c” → D1c; “Over budget D10” → D10; “Cover the overspend D13” → D13; “First spend abroad: make a trip? H3-4” → H3-4; “Trip banner on Expenses H3-1” → H3-1; “Trip banner on Budget H3-2” → H3-2; “+ menu during a trip H3-3” → H3-3; “First day, nothing spent H3-19” → H3-19; “Add cash spent in NT$ H3-12” → H3-12; “Running low H3-9” → H3-9; “Trip money used up H3-10” → H3-10; “Japan coming up, saving behind H2-3” → H2-3; “Ended, no budget H4-1” → H4-1; “Ended with money left H4-2” → H4-2; “Money moved H4-3” → H4-3; “Ended over budget H4-4” → H4-4; “Leftover cash H4-8” → H4-8; “Trip: cash kept H4-3c” → H4-3c; “Taiwan: coming back later H4-5b” → H4-5b; “Brand new budget A4” → A4; “Skipped setup: Expenses A5” → A5; “Skipped setup: no budget yet A6” → A6; “Analytics: nothing spent B11” → B11; “See all: no expenses B12” → B12; “Spending: no categories D11” → D11; “A category with nothing spent D12” → D12; “Recurring: nothing set up E4” → E4; “No funds yet F7” → F7; “No debts yet G6” → G6; “No trips yet H1-1” → H1-1; “No past trips yet H4-9” → H4-9; “Analytics B7a” → B7e; “Tap a slice B8” → B8; “Tap the period B9” → B9; “Long trip: one bar per week H5-1” → H5-1; “Tap a week H5-2” → H5-2; “During a long trip H5-3” → H5-3; “Very long trip: one bar per month H5-4” → H5-4; “Short trip H5-5” → H5-5; “A huge day, empty days, a refund H5-6” → H5-6; “Calendar grid edge cases B4” → B4; “Number pad open C3” → C3; “Smart category: a name used before C4” → C4; “Smart category: a known word C5” → C5; “Smart category: no match C6” → C6; “Smart category on a trip: name used before CT4” → CT4; “Smart category on a trip: known word CT5” → CT5; “Smart category on a trip: no match CT6” → CT6; “More categories C7” → C7; “Repeat C8” → C8; “After Add another C9” → C9; “New category: icon picked D5” → D5; “New category: change the icon D6” → D6; “Two more ways into Recurring E6” → E6; “Move money by amount F6b” → F6b; “Trip flag: searching H1-5” → H1-5; “Trip flag: no match H1-6” → H1-6; “Trip flag: several countries H1-7” → H1-7; “A trip with no budget, just tracking H3-5n” → H3-5n


## A · Getting started (a new user)

### A1 · redesigned
- Board: `docs/design/boards/A1.png`
- Title: A1 · Sign in, with a language button (English ⌄) · ★ CHANGED
- Route: /login
- Taps: “English” → A1a; “Continue with Google” → A1b

### A1a · NEW
- Board: `docs/design/boards/A1a.png`
- Title: A1a · ★ NEW SCREEN · Language sheet (list picker): English, 繁體中文
- Route: /login (language sheet)
- Canvas note: ★ NEW (15 Dec): language on the list picker. Done → back to A1 in that language. Also in Settings › Language and currency (I2).

### A1b · NEW
- Board: `docs/design/boards/A1b.png`
- Title: A1b · ★ NEW SCREEN · Before setup: 3 steps, Start or Set up later
- Route: /onboarding (start)
- Taps: “Start” → A2; “Set up later” → A5
- Canvas note: ★ NEW (15 Dec): what setup asks and how long. Start → A2. Set up later → A5. Progress is kept if you stop halfway.

### A2 · redesigned
- Board: `docs/design/boards/A2.png`
- Title: A2 · Set up step 1 of 3: payday, home currency, income · ★ CHANGED · ✦ 21 Dec: Payday opens A2p, weekend rule line
- Route: /onboarding (step 1)
- Taps: “24th of each month” → A2p; “Next payday Thu 24 Dec” → PK1; “Home currency £ Pound sterling” → A2a; “Continue” → A3

### A2p · NEW
- Board: `docs/design/boards/A2p.png`
- Title: A2p · ✓ DECIDED 21 Dec · Set up: Payday sheet, the 3 ways you’re paid (same as Budget dates, I6)
- Route: /onboarding (step 1, payday sheet)
- Taps: “24th of each month” → A2p; “Next payday Thu 24 Dec” → PK1; “Home currency £ Pound sterling” → A2a; “Continue” → A3; “Done” → A2
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN

### A2a · NEW
- Board: `docs/design/boards/A2a.png`
- Title: A2a · ★ NEW SCREEN · Home currency sheet (list picker): £ € $ NT$ ¥ ₦
- Route: /onboarding (step 1, currency sheet)
- Canvas note: ★ NEW (15 Dec): home currency on the list picker. The £ in the income field follows it.

### A3 · NEW
- Board: `docs/design/boards/A3.png`
- Title: A3 · ★ NEW SCREEN · Set up: categories
- Route: /onboarding (step 2)
- Taps: “Add your own” → D4; “Continue” → A3b

### A3b · NEW
- Board: `docs/design/boards/A3b.png`
- Title: A3b · ★ NEW SCREEN · Set up: savings fund (optional)
- Route: /onboarding (step 3)
- Taps: “Start budgeting” → A4; “Skip for now” → A4

### A4 · redesigned
- Board: `docs/design/boards/A4.png`
- Title: A4 · EMPTY STATE · First day of a new budget: empty Expenses  (copy of CalE2)
- Route: /expenses (budget starts today, nothing spent; a new user is sent to /onboarding)
- Taps: “Trips” → H1-2; “Spent” → FX4s; “Add expense” → C1; “Add a recurring payment” → E5; “Budget” → D1; “Settings” → I1

### A5 · NEW
- Board: `docs/design/boards/A5.png`
- Title: A5 · ★ NEW SCREEN · Skipped setup: Expenses by month, “Set up your budget” banner
- Route: /expenses with no budget yet (setup skipped)
- Taps: “Trips” → H1-2; “Set up your budget See what you can spend each day Set up” → A7; “Add expense” → C1; “Add a recurring payment” → E5; “Budget” → A6; “Settings” → I1
- Canvas note: ★ NEW (15 Dec): setup skipped. Expenses goes by calendar month; logging, voice and trips work. The banner (D1b’s card, no pill) opens A7. No daily amount or bills chip until there’s a budget.

### A6 · NEW
- Board: `docs/design/boards/A6.png`
- Title: A6 · ★ NEW SCREEN · EMPTY STATE · Skipped setup: Budget, “No budget yet”
- Route: /budget with no budget yet
- Taps: “Saving” → F1; “Debts” → G1; “Set up budget” → A7; “Expenses” → A5; “Settings” → I1
- Canvas note: ★ NEW (15 Dec): Budget with no budget. Set up budget → A7. Saving and Debts still work.

### A7 · NEW
- Board: `docs/design/boards/A7.png`
- Title: A7 · ★ NEW SCREEN · Set up later: step 1 again, ✕ to close · ✦ 21 Dec: Payday opens A2p, weekend rule line
- Route: /onboarding?from=later (step 1, close instead of back)
- Taps: “24th of each month” → A2p; “Next payday Thu 24 Dec” → PK1; “Home currency £ Pound sterling” → A2a; “Continue” → A3
- Canvas note: ★ NEW (15 Dec): A2 with ✕ (back to A6) instead of Back. Then A3 → A3b, landing on Budget.


## B · Expenses (home tab, while the Taiwan trip runs: spending at home)

### B1 · redesigned
- Board: `docs/design/boards/B1.png`
- Title: B1 · Expenses home: labelled Trips button, amount grid, Coming up  (copy of Rec1a)
- Route: /expenses
- Taps: “Trips” → H1-2; “Analytics” → B7e; “24 Nov – 23 Dec” → B6; “Spent” → FX4s; “24 £42” → B2; “25 £12” → B2; “26” → B13; “27 £86” → B2; “28 £23” → B2; “29” → B13; “30 £16” → B2; “1 Dec £950” → B2; “2 £31” → B2; “3” → B13; “4 £65” → B2; “5 £32” → B2; “6 £128” → B2; “7 £18” → B2; “8 £10” → B2; “9 £54” → B2; “10 £12” → B2; “11” → B13; “12 £42” → B2; “14” → B3; “15 £12” → B3; “16” → B3; “17” → B3; “18 £35” → B3; “19” → B3; “20 £11” → B3; “21” → B3; “22 £25” → B3; “23 £40” → B3; “See all” → B5; “Pret A Manger Eating out & Socialising £6.40 Card” → B10; “Sainsbury's Grocery £41.80 Card” → B10; “Waitrose Grocery £12.50 Card” → B10; “Uniqlo Shopping £54.30 Card” → B10; “Costa Coffee Eating out & Socialising £9.60 Card” → B10; “TfL Transport £18.00 Card” → B10; “See all” → E1; “Spotify Due Tue 15 Dec £11.99” → E7; “Gym Due Fri 18 Dec £35.00” → E7; “Netflix Due Sun 20 Dec £10.99” → E7; “Phone Due Tue 22 Dec £25.00” → E7; “Clearpay · Zara Due Wed 23 Dec £40.00” → E7; “Budget” → D1; “Settings” → I1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Decided: the header loses its unlabelled recurring icon. The way in is See all in the Coming up header, the same pattern as other sections. The total left to pay sits under the title, so the list has no summary row repeating it.

### FX4 · NEW
- Board: `docs/design/boards/FX4.png`
- Title: FX4 · ✓ DECIDED 21 Dec · Expenses: “Spent” is all outgoings, with ⓘ
- Route: /expenses (Spent ⓘ)
- Taps: “Trips” → H1-2; “Analytics” → B7e; “24 Nov – 23 Dec” → B6; “Spent” → FX4s; “24 £42” → B2; “25 £12” → B2; “26” → B13; “27 £86” → B2; “28 £23” → B2; “29” → B13; “30 £16” → B2; “1 Dec £950” → B2; “2 £31” → B2; “3” → B13; “4 £65” → B2; “5 £32” → B2; “6 £128” → B2; “7 £18” → B2; “8 £10” → B2; “9 £54” → B2; “10 £12” → B2; “11” → B13; “12 £42” → B2; “14” → B3; “15 £12” → B3; “16” → B3; “17” → B3; “18 £35” → B3; “19” → B3; “20 £11” → B3; “21” → B3; “22 £25” → B3; “23 £40” → B3; “See all” → B5; “Pret A Manger Eating out & Socialising £6.40 Card” → B10; “Sainsbury's Grocery £41.80 Card” → B10; “Waitrose Grocery £12.50 Card” → B10; “Uniqlo Shopping £54.30 Card” → B10; “Costa Coffee Eating out & Socialising £9.60 Card” → B10; “TfL Transport £18.00 Card” → B10; “See all” → E1; “Spotify Due Tue 15 Dec £11.99” → E7; “Gym Due Fri 18 Dec £35.00” → E7; “Netflix Due Sun 20 Dec £10.99” → E7; “Phone Due Tue 22 Dec £25.00” → E7; “Clearpay · Zara Due Wed 23 Dec £40.00” → E7; “Budget” → D1; “Settings” → I1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Decided: the header loses its unlabelled recurring icon. The way in is See all in the Coming up header, the same pattern as other sections. The total left to pay sits under the title, so the list has no summary row repeating it.
- Design note: EXPLORATION · NOT PART OF THE SCREEN Fix 4 · decided 21 Dec. Expenses shows all your outgoings for the period in one number, “Spent”, wherever the money came from (trip pot and funds included), with no breakdown on the screen. The ⓘ next to “Spent” opens a sheet (FX4s) that splits it: from your budget, each trip pot and each fund by name. Calendar days and Analytics count everything too; an expense paid from a fund or a trip pot just says “from Emergency savings” or “from Japan trip” under its name. Behind the scenes nothing changes: the Budget tab’s Left to spend only takes off money that came out of this budget, and a trip pot has its own Left on the trip’s page.

### FX4s · NEW
- Board: `docs/design/boards/FX4s.png`
- Title: FX4s · ✓ DECIDED 21 Dec · Expenses: the Spent ⓘ breakdown sheet
- Route: /expenses (Spent sheet)
- Taps: “Trips” → H1-2; “Analytics” → B7e; “24 Nov – 23 Dec” → B6; “Spent” → FX4s; “24 £42” → B2; “25 £12” → B2; “26” → B13; “27 £86” → B2; “28 £23” → B2; “29” → B13; “30 £16” → B2; “1 Dec £950” → B2; “2 £31” → B2; “3” → B13; “4 £65” → B2; “5 £32” → B2; “6 £128” → B2; “7 £18” → B2; “8 £10” → B2; “9 £54” → B2; “10 £12” → B2; “11” → B13; “12 £42” → B2; “14” → B3; “15 £12” → B3; “16” → B3; “17” → B3; “18 £35” → B3; “19” → B3; “20 £11” → B3; “21” → B3; “22 £25” → B3; “23 £40” → B3; “See all” → B5; “Pret A Manger Eating out & Socialising £6.40 Card” → B10; “Sainsbury's Grocery £41.80 Card” → B10; “Waitrose Grocery £12.50 Card” → B10; “Uniqlo Shopping £54.30 Card” → B10; “Costa Coffee Eating out & Socialising £9.60 Card” → B10; “TfL Transport £18.00 Card” → B10; “See all” → E1; “Spotify Due Tue 15 Dec £11.99” → E7; “Gym Due Fri 18 Dec £35.00” → E7; “Netflix Due Sun 20 Dec £10.99” → E7; “Phone Due Tue 22 Dec £25.00” → E7; “Clearpay · Zara Due Wed 23 Dec £40.00” → E7; “Budget” → D1; “Settings” → I1; “Done” → FX4
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Decided: the header loses its unlabelled recurring icon. The way in is See all in the Coming up header, the same pattern as other sections. The total left to pay sits under the title, so the list has no summary row repeating it.
- Design note: DECIDED 21 DEC · NOT PART OF THE SCREEN Tap ⓘ next to “Spent” on Expenses: a sheet like the “a day” one (D1i) splits the total by where the money came from: your budget (the part Left to spend counts), each trip pot and each fund by name, then the total. Rows only appear when there is money from them. Information only; Done closes it. The calendar stays as it is.

### B1q · NEW
- Board: `docs/design/boards/B1q.png`
- Title: B1q · ★ DECIDED 17 Dec · Payment added automatically: quiet “Automatic” label, nothing to confirm
- Route: /expenses (payment added automatically)
- Taps: “Trips” → H1-2; “Analytics” → B7e; “24 Nov – 23 Dec” → B6; “Spent” → FX4s; “24 £42” → B2; “25 £12” → B2; “26” → B13; “27 £86” → B2; “28 £23” → B2; “29” → B13; “30 £16” → B2; “1 Dec £950” → B2; “2 £31” → B2; “3” → B13; “4 £65” → B2; “5 £32” → B2; “6 £128” → B2; “7 £18” → B2; “8 £10” → B2; “9 £54” → B2; “10 £12” → B2; “11” → B13; “12 £42” → B2; “14” → B3; “15” → B3; “16” → B3; “17” → B3; “18 £35” → B3; “19” → B3; “20 £11” → B3; “21” → B3; “22 £25” → B3; “23 £40” → B3; “See all” → B5; “Spotify Subscription £11.99 Automatic” → B10q; “Pret A Manger Eating out & Socialising £6.40 Card” → B10; “Sainsbury's Grocery £41.80 Card” → B10; “Waitrose Grocery £12.50 Card” → B10; “Uniqlo Shopping £54.30 Card” → B10; “Costa Coffee Eating out & Socialising £9.60 Card” → B10; “TfL Transport £18.00 Card” → B10; “See all” → E1; “Gym Due Fri 18 Dec £35.00” → E7; “Netflix Due Sun 20 Dec £10.99” → E7; “Phone Due Tue 22 Dec £25.00” → E7; “Clearpay · Zara Due Wed 23 Dec £40.00” → E7; “Budget” → D1; “Settings” → I1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Decided 17 Dec. Spotify was added on its due day. It looks like any expense: the repeat icon shows where it came from, and “Automatic” sits where the account would be. No chip, no dot, nothing to confirm. If the amount was different, open it and edit; if it never went out, delete it.

### B6 · redesigned
- Board: `docs/design/boards/B6.png`
- Title: B6 · Tap the period: month or budget  (copy of ExpensesSheet)
- Route: /expenses (period sheet)
- Taps: “Trips” → H1-2; “Spent” → FX4s; “Budget” → D1; “Settings” → I1

### B2 · redesigned
- Board: `docs/design/boards/B2.png`
- Title: B2 · Tap a past day: that day's expenses  (copy of CalD3)
- Route: /expenses (past day selected)
- Taps: “Trips” → H1-2; “Spent” → FX4s; “Show recent” → B1; “Add expense on Sun 6 Dec” → C2; “Budget” → D1; “Settings” → I1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Tap a day and the list below switches to it. Tap it again, or Show recent, to go back. Tap another day to switch straight to it.

### B3 · redesigned
- Board: `docs/design/boards/B3.png`
- Title: B3 · Tap a day ahead: what is due  (copy of CalD2)
- Route: /expenses (future day selected)
- Taps: “Trips” → H1-2; “Spent” → FX4s; “Add it now” → B1; “Skip this month” → B1; “Budget” → D1; “Settings” → I1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Tapping a day ahead shows what is due. "Add it now" logs it today if you paid early; "Skip this month" frees the money, which is where the freed-money idea from the backlog would plug in.

### B13 · NEW
- Board: `docs/design/boards/B13.png`
- Title: B13 · ★ NEW SCREEN · EMPTY STATE · A past day with nothing spent
- Route: /expenses (empty past day)
- Taps: “Trips” → H1-2; “Spent” → FX4s; “Show recent” → B1; “Add expense on Thu 3 Dec” → C2; “Budget” → D1; “Settings” → I1

### B4 · redesigned
- Board: `docs/design/boards/B4.png`
- Title: B4 · Edge cases on the grid  (copy of CalE1)
- Route: /expenses (calendar edge cases)
- Taps: “Trips” → H1-2; “Spent” → FX4s; “Budget” → D1; “Settings” → I1

### B5 · redesigned
- Board: `docs/design/boards/B5.png`
- Title: B5 · See all: every expense, grouped by day  (copy of AllExpenses)
- Route: /expenses/all
- Taps: “{{e.name}} {{e.sub}} {{e.amt}} Card” → C2; “Budget” → D1; “Settings” → I1; “Add manually” → C2; “Add by voice” → C11

### B12 · NEW
- Board: `docs/design/boards/B12.png`
- Title: B12 · ★ NEW SCREEN · EMPTY STATE · See all: no expenses yet
- Route: /expenses/all (empty)
- Taps: “December 2026” → B6; “Add expense” → C2

### B10 · NEW
- Board: `docs/design/boards/B10.png`
- Title: B10 · ★ NEW SCREEN · Tap an expense: view and edit it
- Route: /expenses/[id]
- Taps: “Date Thu 10 Dec” → PK1; “Paid from Spending money” → PK2; “Delete” → B1; “Save” → B1

### B10q · NEW
- Board: `docs/design/boards/B10q.png`
- Title: B10q · ★ DECIDED 17 Dec · Its expense screen: “Added automatically on its due day”, no button
- Route: /expenses/[id] (automatic payment)
- Taps: “Date Sun 13 Dec” → PK1; “Paid from Spending money” → PK2; “Delete” → B1q; “Save” → B1q
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Decided 17 Dec. The expense screen for a payment added automatically says so in one grey line under the amount. No question, no button: edit and Save if it was different, Delete if it never went out. The database’s “unchecked” flag is simply not shown.

### B1d · NEW
- Board: `docs/design/boards/B1d.png`
- Title: B1d · ✓ DECIDED 21 Dec · Expense deleted: back on Expenses, toast with Undo (from B10)
- Route: /expenses (after deleting, toast)
- Taps: “Trips” → H1-2; “Analytics” → B7e; “24 Nov – 23 Dec” → B6; “Spent” → FX4s; “24 £42” → B2; “25 £12” → B2; “26” → B13; “27 £86” → B2; “28 £23” → B2; “29” → B13; “30 £16” → B2; “1 Dec £950” → B2; “2 £31” → B2; “3” → B13; “4 £65” → B2; “5 £32” → B2; “6 £128” → B2; “7 £18” → B2; “8 £10” → B2; “9 £54” → B2; “10” → B13; “11” → B13; “12 £42” → B2; “14” → B3; “15 £12” → B3; “16” → B3; “17” → B3; “18 £35” → B3; “19” → B3; “20 £11” → B3; “21” → B3; “22 £25” → B3; “23 £40” → B3; “See all” → B5; “Pret A Manger Eating out & Socialising £6.40 Card” → B10; “Sainsbury's Grocery £41.80 Card” → B10; “Uniqlo Shopping £54.30 Card” → B10; “Costa Coffee Eating out & Socialising £9.60 Card” → B10; “TfL Transport £18.00 Card” → B10; “See all” → E1; “Spotify Due Tue 15 Dec £11.99” → E7; “Gym Due Fri 18 Dec £35.00” → E7; “Netflix Due Sun 20 Dec £10.99” → E7; “Phone Due Tue 22 Dec £25.00” → E7; “Clearpay · Zara Due Wed 23 Dec £40.00” → E7; “Undo” → B10; “Budget” → D1; “Settings” → I1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Decided: the header loses its unlabelled recurring icon. The way in is See all in the Coming up header, the same pattern as other sections. The total left to pay sits under the title, so the list has no summary row repeating it.

### B7e · NEW
- Board: `docs/design/boards/B7e.png`
- Title: B7e · ✓ DECIDED 21 Dec · Analytics: Everything, compared with last budget
- Route: /expenses (Analytics tab, Everything)
- Taps: “Trips” → H1-2; “Budget” → D1; “Settings” → I1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Decided 21 Dec. Default view: Everything, the same total as Expenses “Spent” (FX4). Trip and fund spending sits in its real category, with the source on the second line. Each category shows its change since last budget: amber “more”, green “less”, grey “Same” or “Not last time”. “Everything ⌄” opens B7g. Needs and wants count budget spending only. No comparison on your first budget.

### B8 · redesigned
- Board: `docs/design/boards/B8.png`
- Title: B8 · Tap a slice: it focuses (B7e layout, 21 Dec)
- Route: /expenses (Analytics, slice focused)
- Taps: “Trips” → H1-2; “Budget” → D1; “Settings” → I1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Updated 21 Dec to the B7e layout. Tap a slice or a row: it focuses, the rest fade, and the centre shows its share of what’s shown (7% of Everything, 9% of Budget only). The comparison stays on the row. Tap again to clear.

### B7g · NEW
- Board: `docs/design/boards/B7g.png`
- Title: B7g · ✓ DECIDED 21 Dec · Analytics: Count spending from (sheet)
- Route: /expenses (Analytics, Count spending from sheet)
- Taps: “Trips” → H1-2; “Budget” → D1; “Settings” → I1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Decided 21 Dec. Opened from “Everything ⌄” or “Budget only ⌄” in the Categories header. Same sheet and radio rows as the period picker (B9); tapping a row chooses it and closes the sheet. Each row shows its total. The choice is remembered.

### B7f · NEW
- Board: `docs/design/boards/B7f.png`
- Title: B7f · ✓ DECIDED 21 Dec · Analytics: Budget only, compared with last budget
- Route: /expenses (Analytics tab, Budget only)
- Taps: “Trips” → H1-2; “Budget” → D1; “Settings” → I1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Decided 21 Dec. Budget only: £1,529.25, what Left to spend counts. Compared with last budget’s budget spending, so the change is the one you can act on when you set the next budget. The choice is remembered.

### B9 · redesigned
- Board: `docs/design/boards/B9.png`
- Title: B9 · Analytics: tap the period (B7e layout, 21 Dec)
- Route: /expenses (Analytics, period sheet)
- Taps: “Trips” → H1-2; “Budget” → D1; “Settings” → I1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Updated 21 Dec to the B7e layout (Everything, compared with last budget). The period picker itself is unchanged; the comparison always uses the budget before the one picked, or the month before for calendar months.

### B11 · NEW
- Board: `docs/design/boards/B11.png`
- Title: B11 · ★ NEW SCREEN · EMPTY STATE · Analytics: nothing spent yet
- Route: /expenses (Analytics, empty)
- Taps: “Trips” → H1-2; “Calendar” → B1; “24 Nov – 23 Dec” → B6; “Add expense” → C2; “Budget” → D1; “Settings” → I1


## C · Add (the + button): at home

### C1 · redesigned
- Board: `docs/design/boards/C1.png`
- Title: C1 · + menu: Add manually, Add by voice  (copy of MenuOpen)
- Route: + menu (Nav)
- Taps: “Trips” → H1-2; “Spent” → FX4s; “Budget” → D1; “Settings” → I1; “Import from a file” → C16; “Add manually” → C2; “Add by voice” → C11

### C2 · redesigned
- Board: `docs/design/boards/C2.png`
- Title: C2 · Add manually: expense  (copy of AddForm)
- Route: /expenses/new
- Taps: “Date Today, 13 Dec” → PK1; “{{o.label}} {{o.value}}” → PK2; “{{saveLabel}}” → B1

### C3 · redesigned
- Board: `docs/design/boards/C3.png`
- Title: C3 · Tap the amount: phone number pad  (copy of AddTyping)
- Route: /expenses/new (amount focused)
- Taps: “Date Today, 13 Dec” → PK1; “{{o.label}} {{o.value}}” → PK2; “{{saveLabel}}” → B1

### C4 · redesigned
- Board: `docs/design/boards/C4.png`
- Title: C4 · A name used before: its category picked  (copy of SmartCat)
- Route: /expenses/new (known name)
- Taps: “Saving” → C10; “Date Today, 13 Dec” → PK1; “Paid from {{paidFrom}}” → PK2; “Save” → B1

### C5 · redesigned
- Board: `docs/design/boards/C5.png`
- Title: C5 · A known word: matched to a category  (copy of SmartCatKeyword)
- Route: /expenses/new (keyword match)
- Taps: “Saving” → C10; “Date Today, 13 Dec” → PK1; “Paid from {{paidFrom}}” → PK2; “Save” → B1

### C6 · redesigned
- Board: `docs/design/boards/C6.png`
- Title: C6 · No match: most-used first  (copy of SmartCatNone)
- Route: /expenses/new (no match)
- Taps: “Saving” → C10; “Date Today, 13 Dec” → PK1; “Paid from {{paidFrom}}” → PK2; “Save” → B1

### C2n · NEW
- Board: `docs/design/boards/C2n.png`
- Title: C2n · ✓ DECIDED 21 Dec · Netflix added by hand counts as the recurring payment, not added twice
- Route: /expenses/new (matches a recurring payment)
- Taps: “Date Today, 13 Dec” → PK1; “Paid from Spending money” → PK2; “Save” → B1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Decided 21 Dec. When a manual expense matches a recurring payment (same name, amount within 10%, due within 2 days either side), saving it counts as that payment, so the automatic one isn’t added and it leaves Coming up. A tip says so, with “It’s a different payment” to keep both. Imports already warn about this; the form now does the same.

### C7 · redesigned
- Board: `docs/design/boards/C7.png`
- Title: C7 · More categories  (copy of AddMore)
- Route: /expenses/new (More categories sheet)
- Taps: “Date Today, 13 Dec” → PK1; “{{o.label}} {{o.value}}” → PK2; “{{saveLabel}}” → B1

### C8 · redesigned
- Board: `docs/design/boards/C8.png`
- Title: C8 · Repeat  (copy of AddRepeat)
- Route: /expenses/new (Repeat)
- Taps: “Date Today, 13 Dec” → PK1; “{{o.label}} {{o.value}}” → PK2; “{{saveLabel}}” → B1

### C9 · redesigned
- Board: `docs/design/boards/C9.png`
- Title: C9 · After Add another  (copy of AddAnother)
- Route: /expenses/new (after Add another)
- Taps: “Date Today, 13 Dec” → PK1; “{{o.label}} {{o.value}}” → PK2; “{{saveLabel}}” → B1

### C10 · redesigned
- Board: `docs/design/boards/C10.png`
- Title: C10 · Saving tab: into a fund  (copy of AddSaving)
- Route: /expenses/new (Saving tab)
- Taps: “New fund” → F4; “Date Today, 13 Dec” → PK1
- Canvas note: ♻ Reused (15 Dec): trip chips are plain chips with the flag in the icon spot; the extra date text is gone.

### C10s · NEW
- Board: `docs/design/boards/C10s.png`
- Title: C10s · ✓ DECIDED 21 Dec · Saving mid-budget asks where it’s from (PR #28 wording)
- Route: /expenses/new (Saving tab, where it is from)
- Taps: “Expense” → C2; “Saving” → C10; “New fund” → F4; “Date Today, 13 Dec” → PK1; “Set aside £50.00” → F1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Decided 21 Dec, in the live app’s wording (PR #28). Setting money aside mid-budget asks where it’s from. “From this month’s spending money” (default) takes it off Left to spend, since budget and savings come from the same salary. “Money I already had” leaves the budget alone. It can’t take more than is left: past that, the form says so and picks “Money I already had”. Same on a trip’s Set aside (C10b, H2-3). Planned savings in the budget plan are unchanged: they already come off once. In the database this is the to_fund carry (0021_add_to_fund).

### C11 · redesigned
- Board: `docs/design/boards/C11.png`
- Title: C11 · Add by voice: talk (at home, pounds)
- Route: /expenses/voice
- Taps: “Read my expenses” → C12

### C12 · redesigned
- Board: `docs/design/boards/C12.png`
- Title: C12 · Claude reads it (at home)
- Route: /expenses/voice (reading)
- Taps: “Sorting your expenses… ✓ Found 6 things you bought ✓ You sai” → C13

### C17 · NEW
- Board: `docs/design/boards/C17.png`
- Title: C17 · ★ NEW SCREEN · EMPTY STATE · Voice: nothing understood
- Route: /expenses/voice (nothing understood)
- Taps: “Add manually” → C2; “Try again” → C11

### C13 · redesigned
- Board: `docs/design/boards/C13.png`
- Title: C13 · Check the entries (at home)
- Route: /expenses/voice (check entries)
- Taps: “Tap any row to change its name, amount, category or date” → C14; “{{saveLabel}}” → B1s

### C14 · redesigned
- Board: `docs/design/boards/C14.png`
- Title: C14 · Fix one row (at home)
- Route: /expenses/voice (fix one row sheet)
- Taps: “Remove” → C13; “Done” → C13

### B1s · NEW
- Board: `docs/design/boards/B1s.png`
- Title: B1s · ★ NEW SCREEN · Saved by voice at home: back on Expenses (B1) with the saved toast (replaces C15) · ♻ copy of B1
- Route: /expenses (after voice save, toast)
- Taps: “Trips” → H1-2; “Analytics” → B7e; “24 Nov – 23 Dec” → B6; “Spent” → FX4s; “24 £42” → B2; “25 £12” → B2; “26” → B13; “27 £86” → B2; “28 £23” → B2; “29” → B13; “30 £16” → B2; “1 Dec £950” → B2; “2 £31” → B2; “3” → B13; “4 £65” → B2; “5 £32” → B2; “6 £128” → B2; “7 £18” → B2; “8 £10” → B2; “9 £54” → B2; “10 £12” → B2; “11” → B13; “12 £137” → B2; “14” → B3; “15 £12” → B3; “16” → B3; “17” → B3; “18 £35” → B3; “19” → B3; “20 £11” → B3; “21” → B3; “22 £25” → B3; “23 £40” → B3; “See all” → B5; “Pret A Manger Eating out & Socialising £6.40 Card” → B10; “Tesco Grocery £34.20 Card” → B10; “Pret Eating out & Socialising £6.95 Card” → B10; “Uber home Transport £14.20 Card” → B10; “Cinema Eating out & Socialising £24.00 Card” → B10; “Popcorn Eating out & Socialising £6.50 Card” → B10; “Boots Health and fitness £8.99 Card” → B10; “Sainsbury's Grocery £41.80 Card” → B10; “Waitrose Grocery £12.50 Card” → B10; “Uniqlo Shopping £54.30 Card” → B10; “Costa Coffee Eating out & Socialising £9.60 Card” → B10; “TfL Transport £18.00 Card” → B10; “See all” → E1; “Spotify Due Tue 15 Dec £11.99” → E7; “Gym Due Fri 18 Dec £35.00” → E7; “Netflix Due Sun 20 Dec £10.99” → E7; “Phone Due Tue 22 Dec £25.00” → E7; “Clearpay · Zara Due Wed 23 Dec £40.00” → E7; “Budget” → D1; “Settings” → I1; “Undo” → C13
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Decided: the header loses its unlabelled recurring icon. The way in is See all in the Coming up header, the same pattern as other sections. The total left to pay sits under the title, so the list has no summary row repeating it.

### C16 · NEW
- Board: `docs/design/boards/C16.png`
- Title: C16 · ★ NEW SCREEN · Import from a file
- Route: /settings/import
- Taps: “Date Date” → PK2; “Name Description” → PK2; “Amount Amount” → PK2; “Import 39 expenses” → B1


## CT · Add on a trip (only between a trip’s start and end dates)

### CT1 · redesigned
- Board: `docs/design/boards/CT1.png`
- Title: CT1 · + menu on a trip (same as C1; opens the trip versions)
- Route: + menu during a trip
- Taps: “Trips” → H1-2; “Spent” → FX4s; “Budget” → D1; “Settings” → I1; “Import from a file” → C16; “Add manually” → CT2; “Add by voice” → CT11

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

### D1t · redesigned
- Board: `docs/design/boards/D1t.png`
- Title: D1t · Budget: bar tapped shows “£1,529.25 of £3,886.23 spent from your budget” (21 Dec)
- Route: /budget (bar tooltip)
- Taps: “Saving” → F1; “Debts” → G1; “£1,529.25 of £3,886.23 spent from your budget” → D1; “£189.86 a day · 11 days left” → D1i; “£122.98 in bills by 23 Dec 5 payments” → E1; “Add category” → D4; “Housing £0.00 left £950 paid on 1 Dec” → D3; “Grocery £87.57 left of £400” → D3; “Eating out & Socialising £21.50 left of £160” → D3; “Transport £58.00 left of £120” → D3; “Shopping £65.70 left of £120” → D3; “Health and fitness £40.00 left of £40 · nothing spent yet” → D3; “Subscription £47.98 left £22.98 left to pay · Spotify, Netfl” → D3; “Expenses” → B1; “Settings” → I1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Second way in: the Left to spend card ends with what is left to pay this budget; tapping it opens the same Recurring payments screen. Same numbers as the calendar.

### D1i · NEW
- Board: `docs/design/boards/D1i.png`
- Title: D1i · ★ NEW SCREEN · Tap “£189.86 a day”: how it’s worked out (essentials and bills held back) · TEMPLATE
- Route: /budget (daily amount sheet) — new
- Taps: “Saving” → F1; “Debts” → G1; “£189.86 a day · 11 days left” → D1i; “£122.98 in bills by 23 Dec 5 payments” → E1; “Add category” → D4; “Housing £0.00 left £950 paid on 1 Dec” → D3; “Grocery £87.57 left of £400” → D3; “Eating out & Socialising £21.50 left of £160” → D3; “Transport £58.00 left of £120” → D3; “Shopping £65.70 left of £120” → D3; “Health and fitness £40.00 left of £40 · nothing spent yet” → D3; “Subscription £47.98 left £22.98 left to pay · Spotify, Netfl” → D3; “Expenses” → B1; “Settings” → I1; “Done” → D1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Second way in: the Left to spend card ends with what is left to pay this budget; tapping it opens the same Recurring payments screen. Same numbers as the calendar.
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Opened by tapping the “a day” line on the budget card (D1, D1t, D1b, D1c). TEMPLATE: same sheet for every budget, D1’s numbers shown. Rule (decided 15 Dec, option 3): free to spend = left to spend − essentials still to buy (what’s left in each need category: Housing, Grocery, Transport) − bills still due in want categories; ÷ days left, today included. A bill in a need category (rent in Housing) is already inside essentials, so it is never taken off twice: each need category holds back the larger of its money left and its bills still due. Below £0 shows £0.00 a day and the sheet says why.
- Canvas note: ★ NEW SCREEN (15 Dec): the “a day” line opens this sheet. Left to spend − essentials still to buy − bills still due = free to spend, ÷ days left.

### D1w · NEW
- Board: `docs/design/boards/D1w.png`
- Title: D1w · ✓ DECIDED 21 Dec · Savings waiting to be moved: a dot on the Saving tab (opens F1)
- Route: /budget (savings waiting, tab dot)
- Taps: “Saving” → F1; “Debts” → G1; “£189.86 a day · 11 days left” → D1i; “£122.98 in bills by 23 Dec 5 payments” → E1; “Add category” → D4; “Housing £0.00 left £950 paid on 1 Dec” → D3; “Grocery £87.57 left of £400” → D3; “Eating out & Socialising £21.50 left of £160” → D3; “Transport £58.00 left of £120” → D3; “Shopping £65.70 left of £120” → D3; “Health and fitness £40.00 left of £40 · nothing spent yet” → D3; “Subscription £47.98 left £22.98 left to pay · Spotify, Netfl” → D3; “Expenses” → B1; “Settings” → I1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Second way in: the Left to spend card ends with what is left to pay this budget; tapping it opens the same Recurring payments screen. Same numbers as the calendar.
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Decided 21 Dec. While this budget’s savings are waiting to be moved into funds, the Saving tab shows a small dot. Tapping it opens Saving, where the “£400.00 waiting to be moved · Move” card is (F1). The dot goes once it’s moved. No banner, no count.

### D1o · NEW
- Board: `docs/design/boards/D1o.png`
- Title: D1o · ★ NEW STATE · One category over, budget not: amber “1 category over” pill, red row, no action asked
- Route: /budget (one category over)
- Taps: “Saving” → F1; “Debts” → G1; “£186.78 a day · 11 days left” → D1i; “£122.98 in bills by 23 Dec 5 payments” → E1; “Add category” → D4; “Housing £0.00 left £950 paid on 1 Dec” → D3; “Grocery £87.57 left of £400” → D3; “Eating out & Socialising £12.40 over £172.40 of £160” → D3; “Transport £58.00 left of £120” → D3; “Shopping £65.70 left of £120” → D3; “Health and fitness £40.00 left of £40 · nothing spent yet” → D3; “Subscription £47.98 left £22.98 left to pay · Spotify, Netfl” → D3; “Expenses” → B1; “Settings” → I1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN One category is over its limit, but the budget as a whole still has money left, and Left to spend and a day already take the £12.40 off. So nothing has to be done: the amber pill (“1 category over”, “2 categories over”…) and the red row (icon and word, R12) are information, not a to-do, and the bills row stays. If you want to rebalance now, Move money is in that category’s ⋯ menu (D2o). The lesson comes at the end: the review suggests a new limit (D9, “Plan £180 next time?”). Red “Over budget” is only for the whole budget (D10).

### D2 · redesigned
- Board: `docs/design/boards/D2.png`
- Title: D2 · Tap ⋯ on a category: Edit, Move money, Remove from budget (21 Dec)
- Route: /budget (category ⋯ menu)
- Taps: “£189.86 a day · 11 days left” → D1i; “£122.98 in bills by 23 Dec 5 payments” → E1; “Add category” → D4; “Edit” → D7; “Move money” → D13o; “Expenses” → B1; “Settings” → I1

### D2o · NEW
- Board: `docs/design/boards/D2o.png`
- Title: D2o · Category ⋯ menu: Edit, Move money (→ D13o), Remove from budget
- Route: /budget (category ⋯ menu)
- Taps: “Saving” → F1; “Debts” → G1; “£186.78 a day · 11 days left” → D1i; “£122.98 in bills by 23 Dec 5 payments” → E1; “Add category” → D4; “Housing £0.00 left £950 paid on 1 Dec” → D3; “Grocery £87.57 left of £400” → D3; “Eating out & Socialising £12.40 over £172.40 of £160” → D3; “Edit” → D7; “Move money” → D13o; “Transport £58.00 left of £120” → D3; “Shopping £65.70 left of £120” → D3; “Health and fitness £40.00 left of £40 · nothing spent yet” → D3; “Subscription £47.98 left £22.98 left to pay · Spotify, Netfl” → D3; “Expenses” → B1; “Settings” → I1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN ⋯ on a category: Edit, Move money, then “Remove from budget” for a category with expenses (out of this budget on, history kept) or “Delete category” for one with nothing logged (decided 21 Dec). Same menu for every category, over or not. It opens Move money (D13o) with this category to fill. Optional: nothing asks you to use it.

### D13o · NEW
- Board: `docs/design/boards/D13o.png`
- Title: D13o · ★ NEW SCREEN · Move money into one category (from D2o): Move £12.40 → D1
- Route: /budget (move money into one category)
- Taps: “Move £12.40” → D1

### D1m · NEW
- Board: `docs/design/boards/D1m.png`
- Title: D1m · ✓ DECIDED 21 Dec · £12.40 moved to Eating out: toast with Undo (from D13o)
- Route: /budget (money moved, toast)
- Taps: “Saving” → F1; “Debts” → G1; “£186.78 a day · 11 days left” → D1i; “£122.98 in bills by 23 Dec 5 payments” → E1; “Add category” → D4; “Housing £0.00 left £950 paid on 1 Dec” → D3; “Grocery £87.57 left of £400” → D3; “Eating out & Socialising £0.00 left of £172.40” → D3; “Transport £58.00 left of £120” → D3; “Shopping £53.30 left of £107.60” → D3; “Health and fitness £40.00 left of £40 · nothing spent yet” → D3; “Subscription £47.98 left £22.98 left to pay · Spotify, Netfl” → D3; “Undo” → D13o; “Expenses” → B1; “Settings” → I1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Decided 21 Dec (TS1). After “Move £12.40” on D13o. Eating out is back to £0.00 left of £172.40, Shopping is £53.30 left of £107.60, and the pill goes back to On track. Left to spend doesn’t change: money moved between categories. Undo moves it back.

### D1r · NEW
- Board: `docs/design/boards/D1r.png`
- Title: D1r · ✓ DECIDED 21 Dec · Grocery removed from this budget: toast with Undo (from D2)
- Route: /budget (removed from budget, toast)
- Taps: “Saving” → F1; “Debts” → G1; “£197.81 a day · 11 days left” → D1i; “£122.98 in bills by 23 Dec 5 payments” → E1; “Add category” → D4; “Housing £0.00 left £950 paid on 1 Dec” → D3; “Eating out & Socialising £21.50 left of £160” → D3; “Transport £58.00 left of £120” → D3; “Shopping £65.70 left of £120” → D3; “Health and fitness £40.00 left of £40 · nothing spent yet” → D3; “Subscription £47.98 left £22.98 left to pay · Spotify, Netfl” → D3; “Undo” → D2; “Expenses” → B1; “Settings” → I1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Second way in: the Left to spend card ends with what is left to pay this budget; tapping it opens the same Recurring payments screen. Same numbers as the calendar.

### D11 · NEW
- Board: `docs/design/boards/D11.png`
- Title: D11 · ★ NEW SCREEN · EMPTY STATE · Spending: no categories yet
- Route: /budget (no categories)
- Taps: “Saving” → F1; “Debts” → G1; “Add category” → D4; “Expenses” → B1; “Settings” → I1

### D3 · NEW
- Board: `docs/design/boards/D3.png`
- Title: D3 · ★ NEW SCREEN · Tap a category: its own screen · TEMPLATE: same layout for every row
- Route: /budget/[categoryId]
- Taps: “Add expense” → C2; “See all 9 expenses” → D3e
- Canvas note: ℹ TEMPLATE (15 Dec): one layout for every budget category. Example shown: Eating out & Socialising. Same screen, other data: Housing £950 paid of £950 · Grocery £87.57 left of £400 · Eating out & Socialising £21.50 left of £160 · Transport £58.00 left of £120 · Shopping £65.70 left of £120 · Health and fitness £40.00 left of £40 · Subscription £47.98 left (Spotify, Netflix). Every category row on D1 opens this.

### D3e · NEW
- Board: `docs/design/boards/D3e.png`
- Title: D3e · ★ NEW SCREEN · Category with all 9 expenses shown (D3’s “See all 9 expenses” expands the card); Show less
- Route: /budget/[categoryId] (expanded list)
- Taps: “Add expense” → C2; “Show less” → D3
- Canvas note: ★ NEW SCREEN (15 Dec): D3 with the card expanded to all 9 expenses; Show less folds it back to 5.

### D12 · NEW
- Board: `docs/design/boards/D12.png`
- Title: D12 · ★ NEW SCREEN · EMPTY STATE · A category with nothing spent
- Route: /budget/[categoryId] (nothing spent)
- Taps: “Add expense” → C2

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
- Title: D6 · Tap the icon to change it  (copy of NewCatIcons) · ✦ CHANGED 16 Dec: text Done (44 × 64 tap area), all 45 icons
- Route: /budget/categories/new (icon sheet)
- Taps: “{{saveLabel}}” → D1

### D7 · redesigned
- Board: `docs/design/boards/D7.png`
- Title: D7 · Edit a category  (copy of EditCategory)
- Route: /budget/[categoryId]/edit
- Taps: “{{saveLabel}}” → D1

### D10 · NEW
- Board: `docs/design/boards/D10.png`
- Title: D10 · ★ NEW SCREEN · Over budget
- Route: /budget (over budget)
- Taps: “Saving” → F1; “Debts” → G1; “Move money” → D13; “£122.98 in bills by 23 Dec 5 payments” → E1; “Add category” → D4; “Eating out & Socialising £220.00 of £160.00 £60.00 over” → D3; “Shopping £152.00 of £120.00 £32.00 over” → D3; “Grocery £388.40 of £400.00 £11.60 left” → D3; “Transport £118.00 of £120.00 £2.00 left” → D3; “Expenses” → B1; “Settings” → I1

### D10n · NEW
- Board: `docs/design/boards/D10n.png`
- Title: D10n · ✓ DECIDED 21 Dec · Over budget, nothing to cover it with: no Move money, comes off the next budget
- Route: /budget (over budget, nothing to cover it)
- Taps: “Saving” → F1; “Debts” → G1; “£122.98 in bills by 23 Dec 5 payments” → E1; “Add category” → D4; “Eating out & Socialising £220.00 of £160.00 £60.00 over” → D3; “Shopping £152.00 of £120.00 £32.00 over” → D3; “Grocery £400.00 of £400.00 £0.00 left” → D3; “Transport £120.00 of £120.00 £0.00 left” → D3; “Expenses” → B1; “Settings” → I1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN

### D13 · NEW
- Board: `docs/design/boards/D13.png`
- Title: D13 · ★ NEW SCREEN · Over budget: cover the overspend (from D10 Move money)
- Route: /review (cover the overspend) — OverspendReview
- Taps: “Move £84.20” → D1; “Leave it: take it off the next budget” → D10
- Canvas note: ♻ Reused (15 Dec): rebuilt from Move money (F6b): the same amount card, the same rows with an amount field and what's left beside it, and the same “All covered” line. Red amount as on D10.

### D13p · NEW
- Board: `docs/design/boards/D13p.png`
- Title: D13p · ✓ DECIDED 21 Dec · Cover the overspend: only part can be covered (Still over £70.60)
- Route: /budget (cover the overspend, only part)
- Taps: “Move £13.60” → D1; “Leave it: take it off the next budget” → D10
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN

### D1b · redesigned
- Board: `docs/design/boards/D1b.png`
- Title: D1b · Payday: “Action required” pill on “Last budget ended”, Review opens D9; “£86.03 a day”
- Route: /budget (payday, review not done)
- Taps: “Saving” → F1; “Debts” → G1; “Action required Last budget ended £373.83 left over Review” → D9; “£86.03 a day · 31 days left” → D1i; “£1,072.98 in bills by 23 Jan 6 payments” → E1; “Add category” → D4; “Housing £950.00 left of £950 · rent due 1 Jan” → D3; “Grocery £400.00 left of £400” → D3; “Eating out & Socialising £160.00 left of £160” → D3; “Transport £120.00 left of £120” → D3; “Shopping £120.00 left of £120” → D3; “Health and fitness £40.00 left of £40” → D3; “Subscription £60.00 left £60 to pay · Spotify, Netflix” → D3; “Expenses” → B1; “Settings” → I1
- Canvas note: ♻ Reused (15 Dec): the review banner is the trip banner from B1; the rest is D1.

### D9 · redesigned
- Board: `docs/design/boards/D9.png`
- Title: D9 · Budget review: where the left-over came from, “Where should the rest go?”, Carry over + Decide later
- Route: /review
- Taps: “Split it” → D9s; “Carry over £373.83” → D9c; “Decide later” → D1b; “See all” → B7e; “Use £180” → D8

### D9s · redesigned
- Board: `docs/design/boards/D9s.png`
- Title: D9s · D9 with Split it picked: button becomes “Split £373.83”, opens D9d
- Route: /review (Split it picked)
- Taps: “Next budget Default” → D9; “Split £373.83” → D9d; “Decide later” → D1b; “See all” → B7e; “Use £180” → D8

### D9d · NEW
- Board: `docs/design/boards/D9d.png`
- Title: D9d · ★ NEW SCREEN · Split what’s left (from D9s “Split £373.83”) · ♻ built from F6b
- Route: /review (split what is left) — new screen
- Taps: “Split £373.83” → D8

### D9c · NEW
- Board: `docs/design/boards/D9c.png`
- Title: D9c · ★ NEW SCREEN · Review just done: green line + toast with Undo
- Route: /review (just done)
- Taps: “See all” → B7e; “Use £180” → D8; “Undo” → D9

### D9r · NEW
- Board: `docs/design/boards/D9r.png`
- Title: D9r · ★ NEW SCREEN · Review, coming back later: H4-5 row “£373.83 left over · Carried into next budget” (from LX3)
- Route: /review (coming back later)
- Taps: “See all” → B7e; “Use £180” → D8

### D8 · redesigned
- Board: `docs/design/boards/D8.png`
- Title: D8 · ✓ DECIDED 21 Dec · Set the next budget: the total first, slim bar on scroll (scroll it)
- Route: /budget/edit (set new budget)
- Taps: “24 Dec – 23 Jan” → D8d; “Add category” → D4; “Start on Thu 24 Dec” → D1c
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Decided 21 Dec (option B + slim bar). The answer first: what you have to spend this budget, split into what’s in categories and what’s free for anything. The inputs follow under “Where it comes from”. Scroll down to the categories and the card shrinks into a slim bar above Start, “£2,410.06 not in a category yet”, which updates as you type. Neutral colours: money not in a category isn’t a problem. Tap the dates under “Next budget” (⌄) to change when it starts (D8d); Pocket already moves payday for weekends, bank holidays and December (I6). Scroll this board to try it.

### D8b · NEW
- Board: `docs/design/boards/D8b.png`
- Title: D8b · ✓ DECIDED 21 Dec · Next budget scrolled: slim bar above Start
- Route: /budget/edit (scrolled, slim bar)
- Taps: “24 Dec – 23 Jan” → D8d; “Add category” → D4; “Start on Thu 24 Dec” → D1c
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Decided 21 Dec. D8 scrolled to the categories: the top card is out of view, so the slim bar shows above Start (slides up 12 px and fades in, 240 ms).

### D8s · NEW
- Board: `docs/design/boards/D8s.png`
- Title: D8s · ✓ DECIDED 21 Dec · Next budget after moving money to savings: “To savings − £50.00” (PR #28)
- Route: /budget/edit (after moving money to savings)
- Taps: “24 Dec – 23 Jan” → D8d; “Add category” → D4; “Start on Thu 24 Dec” → D1c
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Decided 21 Dec. D8 after you moved money to savings last budget (PR #28): “To savings − £50.00” sits with the other inputs, and the total and split use it (£4,210.06). Tap the dates under “Next budget” (⌄) to change when it starts (D8d); Pocket already moves payday for weekends, bank holidays and December (I6).

### D8m · NEW
- Board: `docs/design/boards/D8m.png`
- Title: D8m · ✓ DECIDED 21 Dec · Next budget on a moved payday: why, plus “Change”
- Route: /budget/edit (payday moved)
- Taps: “Change” → D8d; “Add category” → D4; “Start on Fri 18 Dec” → D1c
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Decided 21 Dec. The next budget when Pocket moved payday (here December’s 20th is a Sunday, so it starts Fri 18 Dec). Header and Start use the real date; one line says why, with “Change” for the rare surprise, opening D8d.

### D8d · NEW
- Board: `docs/design/boards/D8d.png`
- Title: D8d · ✓ DECIDED 21 Dec · When does this budget start? (from the dates or “Change”)
- Route: /budget/edit (when does it start sheet)
- Taps: “24 Dec – 23 Jan” → D8d; “Add category” → D4; “Start on Thu 24 Dec” → D1c
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Decided 21 Dec. Opened from the dates under “Next budget” (D8) or “Change” on a moved payday (D8m). Same sheet and radio rows as the period picker (B9). Picking today ends the current budget today; the new one still ends on its usual date, so it’s a few days longer. Changes this budget only; the rule lives in Budget dates (I6).

### D8e · NEW
- Board: `docs/design/boards/D8e.png`
- Title: D8e · ✓ DECIDED 21 Dec · Next budget, no categories yet
- Route: /budget/edit (no categories)
- Taps: “24 Dec – 23 Jan” → D8d; “Add a category” → D4; “Start on Thu 24 Dec” → D1c
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Decided 21 Dec. With no categories: the card says all of it is free for anything; the bar, the split and the slim bar only appear once there’s a category. Tap the dates under “Next budget” (⌄) to change when it starts (D8d); Pocket already moves payday for weekends, bank holidays and December (I6).

### D8z · NEW
- Board: `docs/design/boards/D8z.png`
- Title: D8z · ✓ DECIDED 21 Dec · Next budget, nothing entered
- Route: /budget/edit (nothing entered)
- Taps: “24 Dec – 23 Jan” → D8d; “Add a category” → D4
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Decided 21 Dec. With nothing entered: grey £0.00 and what to do; Start stays off until there’s an income. Rare: this screen normally opens filled in from your last budget.

### D1c · redesigned
- Board: `docs/design/boards/D1c.png`
- Title: D1c · New budget, day 1 (from D8 Start): “£86.03 a day · 31 days left”, no left-over line
- Route: /budget (new budget, day 1)
- Taps: “Saving” → F1; “Debts” → G1; “£86.03 a day · 31 days left” → D1i; “£1,072.98 in bills by 23 Jan 6 payments” → E1; “Add category” → D4; “Housing £950.00 left of £950 · rent due 1 Jan” → D3; “Grocery £400.00 left of £400” → D3; “Eating out & Socialising £160.00 left of £160” → D3; “Transport £120.00 left of £120” → D3; “Shopping £120.00 left of £120” → D3; “Health and fitness £40.00 left of £40” → D3; “Subscription £60.00 left £60 to pay · Spotify, Netflix” → D3; “Expenses” → B1; “Settings” → I1

### ST1d · NEW
- Board: `docs/design/boards/ST1d.png`
- Title: ST1d · ★ DECIDED · First open: changed digits roll down, then pill and “−£84.20” (Replay)
- Route: /budget (starts short, first open)
- Taps: “Starts £84.20 short” → ST1e; “Saving” → F1; “Debts” → G1; “−£84.20” → ST1e; “£83.31 a day · 31 days left” → ST1e; “£1,072.98 in bills by 23 Jan 6 payments” → E1; “Add category” → D4; “Housing £950.00 left of £950 · rent due 1 Jan” → D3; “Grocery £400.00 left of £400” → D3; “Eating out & Socialising £160.00 left of £160” → D3; “Transport £120.00 left of £120” → D3; “Shopping £120.00 left of £120” → D3; “Health and fitness £40.00 left of £40” → D3; “Subscription £60.00 left £60 to pay · Spotify, Netflix” → D3; “Expenses” → B1; “Settings” → I1
- Design note: EXPLORATION · NOT PART OF THE SCREEN C with the roll (decided 17 Dec). The first time you open the new budget, only the digits of Left to spend that change roll downwards from £4,260.06 to £4,175.86 (0.5s each, 60ms stagger, after a 0.3s pause), while the number flashes amber and settles back to ink. “a day” stays still at £83.31, so only one number moves. When the roll lands, “−£84.20” slides 8px in from the left and fades in (0.45s, after a 0.12s beat). The “Starts £84.20 short” pill does not animate: like every other status pill, it is simply there when the screen opens. The amber line stays while you are in the app and is gone the next time you open it; the pill stays until day 3. Tapping ⓘ (44px target) or the pill opens the same sheet (ST1e). Plays once only. Reduced motion: no count, final numbers and pill shown at once. Screen readers hear only the final numbers and the pill. ▶ Replay

### ST1c · NEW
- Board: `docs/design/boards/ST1c.png`
- Title: ST1c · ★ DECIDED · Starts short: amber pill + “−£84.20”, one ⓘ on “a day”, normal status from day 3
- Route: /budget (starts short)
- Taps: “Starts £84.20 short” → ST1e; “Saving” → F1; “Debts” → G1; “−£84.20” → ST1e; “£83.31 a day · 31 days left” → ST1e; “£1,072.98 in bills by 23 Jan 6 payments” → E1; “Add category” → D4; “Housing £950.00 left of £950 · rent due 1 Jan” → D3; “Grocery £400.00 left of £400” → D3; “Eating out & Socialising £160.00 left of £160” → D3; “Transport £120.00 left of £120” → D3; “Shopping £120.00 left of £120” → D3; “Health and fitness £40.00 left of £40” → D3; “Subscription £60.00 left £60 to pay · Spotify, Netflix” → D3; “Expenses” → B1; “Settings” → I1
- Design note: EXPLORATION · NOT PART OF THE SCREEN C · “Starts £84.20 short” (recommended). Names the real cause, same amber pill and icon as “1 category over” (D1o). Tapping it opens a short sheet: “Your last budget went £84.20 over. You chose to take it off this one.” Left to spend and the a-day figure already take it off. From day 3 the pill hands over to the normal status (On track, Tight…), as running low does on trips (R30).

### ST1e · NEW
- Board: `docs/design/boards/ST1e.png`
- Title: ST1e · ★ DECIDED 21 Dec · One sheet: your plan − over last budget = Left to spend, then the a-day sum
- Route: /budget (starts short sheet)
- Taps: “Starts £84.20 short” → ST1e; “Saving” → F1; “Debts” → G1; “−£84.20” → ST1e; “£83.31 a day · 31 days left” → ST1e; “£1,072.98 in bills by 23 Jan 6 payments” → E1; “Add category” → D4; “Housing £950.00 left of £950 · rent due 1 Jan” → D3; “Grocery £400.00 left of £400” → D3; “Eating out & Socialising £160.00 left of £160” → D3; “Transport £120.00 left of £120” → D3; “Shopping £120.00 left of £120” → D3; “Health and fitness £40.00 left of £40” → D3; “Subscription £60.00 left £60 to pay · Spotify, Netflix” → D3; “Expenses” → B1; “Settings” → I1; “Done” → ST1c
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Decided 21 Dec (from LE7d). The one sheet for a budget that starts short, opened from the pill, “−£84.20” or the “a day ⓘ” line: D1i with two rows on top (your plan, over last budget). Every other budget opens D1i as it is. One ⓘ per card, always on the “a day” line.

### DP · reference
- Board: `docs/design/boards/DP.png`
- Title: DP · ✓ DECIDED 21 Dec · Status pill: which one shows, in order
- Route: — status pill order reference, not a screen
- Taps: “D10” → D10; “D1b” → D1b; “D1o” → D1o; “ST1c” → ST1c; “D1c” → D1c; “D1” → D1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Decided 21 Dec. Order for the Budget pill. “Over budget” beats everything, then anything that asks you to act, then warnings, then the calm ones. No “1 category low”: a category with money left isn’t news. Tight and Spending fast are existing states with no board yet; they use the same amber pill. Each pill opens what explains it, as today.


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

### E7 · NEW
- Board: `docs/design/boards/E7.png`
- Title: E7 · ★ NEW SCREEN · Tap a payment: view and edit it · TEMPLATE: same layout for every row
- Route: /expenses/recurring/[id] — new route
- Taps: “How often Monthly” → PK2; “Next payment Sun 20 Dec” → PK1; “Category Subscription” → PK2; “Paid from Spending money” → PK2; “Pays off a debt No” → PK2; “Pause this payment” → E2; “Delete” → E2; “Save” → E1
- Canvas note: ℹ TEMPLATE (15 Dec): one layout for every recurring payment. Example shown: Netflix. Same screen, other data: Spotify £11.99 monthly, next Tue 15 Dec · Gym £35.00 monthly, Fri 18 Dec · Netflix £10.99 monthly, Sun 20 Dec · Phone £25.00 monthly, Tue 22 Dec · Clearpay · Zara £40.00, 2 of 4 left, pays off a debt · Rent £950.00 monthly, Fri 1 Jan. Every row on E1 opens this.

### E8 · NEW
- Board: `docs/design/boards/E8.png`
- Title: E8 · ★ NEW SCREEN · Add a recurring payment
- Route: /expenses/recurring/new — new route
- Taps: “Add payment” → E1
- Canvas note: ♻ Reused (15 Dec): built from C4 (name field, chips, smart category line, rows). Pills fit on 2 lines.

### E6 · redesigned
- Board: `docs/design/boards/E6.png`
- Title: E6 · Two more ways in  (copy of Rec1g)
- Route: /expenses/recurring (suggestion card)
- Taps: “Trips” → H1-2; “Yes, add it” → E6y; “No” → E6n; “Spent” → FX4s; “See all expenses” → B5; “Budget” → D1; “Settings” → I1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Two more ways in that need no hunting: the app spots a payment that repeats and asks (it already does this for imports), and the Add form's Repeat row turns any expense into a recurring payment as you log it.

### E6y · NEW
- Board: `docs/design/boards/E6y.png`
- Title: E6y · ★ NEW SCREEN · “Make it recurring” tapped: card goes, toast “Netflix is now a recurring payment” + Undo
- Route: /expenses/recurring (made recurring, toast)
- Taps: “Trips” → H1-2; “Spent” → FX4s; “See all expenses” → B5; “Budget” → D1; “Settings” → I1; “Undo” → E6
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Two more ways in that need no hunting: the app spots a payment that repeats and asks (it already does this for imports), and the Add form's Repeat row turns any expense into a recurring payment as you log it.
- Canvas note: ★ NEW SCREEN (15 Dec): Make it recurring just makes it recurring; no new screen. Undo returns to E6.

### E6n · NEW
- Board: `docs/design/boards/E6n.png`
- Title: E6n · ★ NEW SCREEN · “Not recurring” tapped: card goes, toast “Okay, we won’t ask about Netflix again” + Undo
- Route: /expenses/recurring (not recurring, toast)
- Taps: “Trips” → H1-2; “Spent” → FX4s; “See all expenses” → B5; “Budget” → D1; “Settings” → I1; “Undo” → E6
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Two more ways in that need no hunting: the app spots a payment that repeats and asks (it already does this for imports), and the Add form's Repeat row turns any expense into a recurring payment as you log it.
- Canvas note: ★ NEW SCREEN (15 Dec): Not recurring just dismisses the suggestion. Replaces B10n (removed: it opened the expense, which wasn’t the intent).

### E3 · redesigned
- Board: `docs/design/boards/E3.png`
- Title: E3 · EMPTY STATE · Nothing set up: Coming up invites you  (copy of Rec1e)
- Route: /expenses (Coming up, nothing set up)
- Taps: “Trips” → H1-2; “Spent” → FX4s; “Add a recurring payment” → E5; “See all expenses” → B5; “Budget” → D1; “Settings” → I1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN No recurring payments yet: Coming up stays on the screen as an invitation instead of disappearing, so the way in is always in the same place.

### E4 · redesigned
- Board: `docs/design/boards/E4.png`
- Title: E4 · EMPTY STATE · Nothing set up: Budget invites you  (copy of Rec1f)
- Route: /budget (no recurring set up)
- Taps: “Add your bills and subscriptions” → E5; “Add category” → D4; “Expenses” → B1; “Settings” → I1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN On Budget, the same row invites you to add them. Until you do, the daily amount can't hold money back for bills, so it's worth the nudge.

### E5 · redesigned
- Board: `docs/design/boards/E5.png`
- Title: E5 · EMPTY STATE · First visit  (copy of RecEmpty)
- Route: /expenses/recurring (first visit)
- Taps: “Rent” → E8; “Phone” → E8; “Council tax” → E8; “Energy” → E8; “Netflix” → E8; “Spotify” → E8; “Add a recurring payment” → E8
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN First visit: tapping a suggestion opens the add form with the name and category filled in. "Add a recurring payment" opens it blank.


## F · Budget: Saving

### F1 · redesigned
- Board: `docs/design/boards/F1.png`
- Title: F1 · Saving tab: your funds  (copy of Funds)
- Route: /budget (Saving)
- Taps: “Spending” → D1; “Debts” → G1; “Move” → F6; “Add fund” → F4; “All trips” → H1-2; “🇹🇼 Taiwan £1,617.60 left Spending now · day 10 of 43 £47 a d” → H3-5; “🇯🇵 Japan £800.00 Saving · £800 of £2,000 in 112 days” → H2-2; “Expenses” → B1; “Settings” → I1

### F2 · redesigned
- Board: `docs/design/boards/F2.png`
- Title: F2 · Tap ⋯ on a fund  (copy of FundsMenu)
- Route: /budget (fund ⋯ menu)
- Taps: “Spending” → D1; “Debts” → G1; “Move” → F6; “Add fund” → F4; “All trips” → H1-2; “🇹🇼 Taiwan £1,617.60 left Spending now · day 10 of 43 £47 a d” → H3-5; “🇯🇵 Japan £800.00 Saving · £800 of £2,000 in 112 days” → H2-2; “Expenses” → B1; “Settings” → I1

### F3 · redesigned
- Board: `docs/design/boards/F3.png`
- Title: F3 · Tap a fund: its own screen  (copy of FundDetail) · TEMPLATE: same layout for every row
- Route: /budget/funds/[fundId]
- Taps: 
- Canvas note: ℹ TEMPLATE (15 Dec): one layout for every fund. Example shown: Emergency savings. Same screen, other data: Emergency savings £1,900 of £5,000 (38%), no date · Investment £100, no target. Trips have their own screens (H2, H3). Every fund row on F1 opens this.

### FA1 · NEW
- Board: `docs/design/boards/FA1.png`
- Title: FA1 · ✓ DECIDED 21 Dec · Fund: Add money asks where it’s from (live app’s add_to_fund, C10s pattern)
- Route: /budget/funds/[fundId] (Add money sheet)
- Taps: “Add £100.00” → F3
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN

### FA2 · NEW
- Board: `docs/design/boards/FA2.png`
- Title: FA2 · ✓ DECIDED 21 Dec · Fund: Withdraw asks where it goes (live app’s withdraw_from_fund)
- Route: /budget/funds/[fundId] (Withdraw sheet)
- Taps: “Withdraw £100.00” → F3
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN

### F4 · redesigned
- Board: `docs/design/boards/F4.png`
- Title: F4 · Add fund  (copy of NewFund)
- Route: /budget/funds/new
- Taps: “Add fund” → F1

### F6 · NEW
- Board: `docs/design/boards/F6.png`
- Title: F6 · ★ NEW SCREEN · Move money into funds
- Route: /budget (move money into funds) — MoveSavingsSheet
- Taps: “Move £400.00” → F1

### F6b · NEW
- Board: `docs/design/boards/F6b.png`
- Title: F6b · ★ NEW SCREEN · Move money into funds: Amount selected
- Route: /budget (move money, Amount)
- Taps: “Move £400.00” → F1
- Canvas note: ★ NEW SCREEN: F6 with Amount selected. Type an amount per fund; its share of £400 shows beside it.

### F7 · NEW
- Board: `docs/design/boards/F7.png`
- Title: F7 · ★ NEW SCREEN · EMPTY STATE · No funds yet
- Route: /budget (Saving, no funds)
- Taps: “Spending” → D1; “Debts” → G1; “Add fund” → F4; “Expenses” → B1; “Settings” → I1


## G · Budget: Debts

### G1 · redesigned
- Board: `docs/design/boards/G1.png`
- Title: G1 · Debts tab: what you owe  (copy of Debts)
- Route: /budget (Debts)
- Taps: “Spending” → D1; “Saving” → F1; “Add debt” → G5; “{{r.name}} {{r.left}} {{r.line}} {{r.right}}” → G3; “Expenses” → B1; “Settings” → I1

### G2 · redesigned
- Board: `docs/design/boards/G2.png`
- Title: G2 · Tap ⋯ on a debt  (copy of DebtsMenu)
- Route: /budget (debt ⋯ menu)
- Taps: “Spending” → D1; “Saving” → F1; “Add debt” → G5; “{{r.name}} {{r.left}} {{r.line}} {{r.right}}” → G3; “Expenses” → B1; “Settings” → I1

### G3 · redesigned
- Board: `docs/design/boards/G3.png`
- Title: G3 · Tap a debt: its own screen  (copy of DebtDetail)
- Route: /budget/debts/[debtId]
- Taps: “Log a payment” → G4

### G4 · redesigned
- Board: `docs/design/boards/G4.png`
- Title: G4 · Log a payment  (copy of DebtPayment)
- Route: /expenses/new (log a debt payment)
- Taps: “Saving” → C10; “Save” → G3

### G5 · redesigned
- Board: `docs/design/boards/G5.png`
- Title: G5 · Add debt  (copy of NewDebt)
- Route: /budget/debts/new
- Taps: “Add debt” → G1

### G6 · redesigned
- Board: `docs/design/boards/G6.png`
- Title: G6 · EMPTY STATE · No debts yet  (copy of DebtsEmpty)
- Route: /budget (Debts, none)
- Taps: “Spending” → D1; “Saving” → F1; “Add debt” → G5; “{{r.name}} {{r.left}} {{r.line}} {{r.right}}” → G3; “Expenses” → B1; “Settings” → I1


## H1 · Trips: find Trips and make a trip

### H1-1 · redesigned
- Board: `docs/design/boards/H1-1.png`
- Title: H1-1 · EMPTY STATE · Trips: none yet  (copy of J02)
- Route: /expenses/trips
- Taps: “Add a trip” → H1-3

### H1-2 · redesigned
- Board: `docs/design/boards/H1-2.png`
- Title: H1-2 · Trips list: now, coming up, past  (copy of J03)
- Route: /expenses/trips
- Taps: “Add a trip” → H1-3; “🇹🇼 Taiwan Day 10 of 43 · £312.40 spent £23.17 today” → H3-5; “🇯🇵 Japan 4–18 Apr · saved £800 of £2,000 In 112 days” → H2-2; “🇵🇹 Lisbon 20–23 May · no budget In 158 days” → H2-1; “🇫🇷 Paris Aug 2026 · 5 days · £97 a day £486.20” → H4-5; “🇪🇸 Barcelona May 2026 · 4 days · £88 a day £352.75” → H4-5

### H1-3 · redesigned
- Board: `docs/design/boards/H1-3.png`
- Title: H1-3 · New trip: empty  (copy of J04)
- Route: /expenses/trips/new (and its sheets)
- Taps: “Dates Choose” → H1-8; “Add stops, for a trip to several places” → H3-15; “Set a budget Optional. Plan it and save for it” → H1-9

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

### H1-10 · redesigned
- Board: `docs/design/boards/H1-10.png`
- Title: H1-10 · With a budget: total, then known costs  (copy of E1)
- Route: /expenses/trips/new (and its sheets)
- Taps: “Flights Dearest option £600 Estimate” → H1-12; “Add a cost” → H1-11; “Create trip” → H2-2

### H1-11 · redesigned
- Board: `docs/design/boards/H1-11.png`
- Title: H1-11 · Add a cost  (copy of E2)
- Route: /expenses/trips/new (and its sheets)
- Taps: “Flights Dearest option £600 Estimate” → H1-12; “Add a cost” → H1-11; “Done” → H1-10; “Add cost” → H1-10

### H1-12 · redesigned
- Board: `docs/design/boards/H1-12.png`
- Title: H1-12 · Booked: the real price  (copy of E3)
- Route: /expenses/trips/new (and its sheets)
- Taps: “Flights Dearest option £600 Estimate” → H1-12; “Add a cost” → H1-11; “Done” → H1-10; “Mark as booked” → H1-13

### H1-13 · redesigned
- Board: `docs/design/boards/H1-13.png`
- Title: H1-13 · Booked for less  (copy of E3b)
- Route: /expenses/trips/new (and its sheets)
- Taps: “Flights £100 under your estimate £500 Booked” → H1-12; “Add a cost” → H1-11; “Undo” → H1-12; “Create trip” → H2-2


## H2 · Trips: before the trip

### H2-1 · redesigned
- Board: `docs/design/boards/H2-1.png`
- Title: H2-1 · Coming up, no budget  (copy of J08)
- Route: /expenses/trips/[id]
- Taps: “Summary” → H2-1; “Add a cost” → H1-11; “Set a budget” → H1-10

### H2-2 · redesigned
- Board: `docs/design/boards/H2-2.png`
- Title: H2-2 · Coming up, saving on track  (copy of E4)
- Route: /expenses/trips/[id]
- Taps: “Summary” → H2-2; “Expenses” → H2-4; “Set aside” → C10b; “Add a cost” → H1-11

### H2-3 · redesigned
- Board: `docs/design/boards/H2-3.png`
- Title: H2-3 · Coming up, saving behind  (copy of J10)
- Route: /expenses/trips/[id]
- Taps: “Summary” → H2-3; “Expenses” → H2-4; “Set aside” → C10b

### C10b · NEW
- Board: `docs/design/boards/C10b.png`
- Title: C10b · ★ NEW SCREEN · Set aside from a trip: the trip is picked
- Route: /expenses/new (Saving tab, trip picked)
- Taps: “New fund” → F4; “Date Today, 13 Dec” → PK1
- Canvas note: ★ NEW SCREEN: C10 opened from a trip, with the trip picked

### FX3 · NEW
- Board: `docs/design/boards/FX3.png`
- Title: FX3 · ✓ DECIDED 21 Dec · A booked trip cost and its expense are linked: “✓ Paid · in Expenses”, counted once
- Route: /expenses/trips/[id] (cost paid, linked)
- Taps: “Summary” → H2-2; “Expenses” → H2-4; “Set aside” → C10b; “Add a cost” → H1-11
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Decided 21 Dec · A booked cost and the expense that paid it are one thing. Marking Flights as paid adds (or links) the expense, paid from the trip’s money, and the row links to it. A cost with a linked expense is counted once: the trip’s Left takes the expense, not the cost again. Logging the flight first (R29) and then booking the cost links the two instead of adding £500 twice.

### H2-4 · redesigned
- Board: `docs/design/boards/H2-4.png`
- Title: H2-4 · EMPTY STATE · Expenses tab: nothing yet  (copy of J13)
- Route: /expenses/trips/[id]
- Taps: “Summary” → H2-2; “Expenses” → H2-4; “Add expense” → CT2j


## H3 · Trips: during the trip

### H3-1 · redesigned
- Board: `docs/design/boards/H3-1.png`
- Title: H3-1 · Banner on Expenses  (copy of T1b)
- Route: /expenses (trip banner)
- Taps: “Trips” → H1-2; “🇹🇼 Taiwan · day 10 of 43 £1,617.60 left · £47.58 a day Open” → H3-5; “Spent” → FX4s; “Budget” → D1; “Settings” → I1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN 1b. While a trip runs, a banner sits above the calendar: where you are, how much trip money is left and what that means a day. Tap it to open the trip.

### H3-2 · redesigned
- Board: `docs/design/boards/H3-2.png`
- Title: H3-2 · Banner on Budget  (copy of T1c)
- Route: /budget (trip banner)
- Taps: “🇹🇼 Taiwan · day 10 of 43 £1,617.60 left · £47.58 a day Open” → H3-5; “Expenses” → B1; “Settings” → I1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN 1c. While a trip runs, the same banner sits at the top of Budget too. It disappears the day after the trip ends (then the trip shows its after-trip summary).

### H3-3 · redesigned
- Board: `docs/design/boards/H3-3.png`
- Title: H3-3 · + menu during a trip  (copy of T1d)
- Route: + menu during a trip
- Taps: “Trips” → H1-2; “🇹🇼 Taiwan · day 10 of 43 £1,617.60 left · £47.58 a day Open” → H3-5; “Spent” → FX4s; “Budget” → D1; “Settings” → I1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN 1d. During a trip, Add manually becomes Add to Taiwan trip, so trip spending lands in the trip by default. Import moved here from the header.

### H3-4 · redesigned
- Board: `docs/design/boards/H3-4.png`
- Title: H3-4 · First expense abroad: make a trip?  (copy of T1e)
- Route: /expenses (AbroadPrompt)
- Taps: “Trips” → H1-2; “Not now” → B1; “Add a trip” → H1-3; “Spent” → FX4s; “Budget” → D1; “Settings” → I1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN 1e. Shown once, right after the first expense in another currency (or foreign cash, or a voice entry with NT$). Dismiss with ✕ or Not now and it never returns for that trip.

### H3-5 · redesigned
- Board: `docs/design/boards/H3-5.png`
- Title: H3-5 · Taiwan with its pot: spending money left
- Route: /expenses/trips/[id]
- Taps: “Summary” → H3-5; “Expenses” → H3-11; “Add a cost” → H4-10; “Take out cash” → H3-14

### H3-5n · redesigned
- Board: `docs/design/boards/H3-5n.png`
- Title: H3-5n · Pattern: a trip with no budget, just tracking (old H3-5, Taiwan numbers as an example)
- Route: /expenses/trips/[id]
- Taps: “Summary” → H3-5n; “Expenses” → H3-11; “Set a budget” → H4-10
- Canvas note: Kept as a pattern: what a trip looks like when it has no budget. Nothing links here now, because Taiwan has a pot.

### H3-6 · redesigned
- Board: `docs/design/boards/H3-6.png`
- Title: H3-6 · With a budget: spending money left  (copy of E5)
- Route: /expenses/trips/[id]
- Taps: “Summary” → H3-6; “Expenses” → H3-11b; “Add a cost” → H3-7; “Add a cost” → H1-11

### H3-7 · redesigned
- Board: `docs/design/boards/H3-7.png`
- Title: H3-7 · Add a cost while away  (copy of E6)
- Route: /expenses/trips/[id]
- Taps: “Summary” → H3-7; “Expenses” → H3-11b; “Done” → H3-6; “Add cost” → H3-8

### H3-8 · redesigned
- Board: `docs/design/boards/H3-8.png`
- Title: H3-8 · Plans changed: new daily figure  (copy of E7)
- Route: /expenses/trips/[id]
- Taps: “Summary” → H3-8; “Expenses” → H3-11b; “Undo” → H3-6; “Add a cost” → H3-7

### H3-9 · redesigned
- Board: `docs/design/boards/H3-9.png`
- Title: H3-9 · Running low  (copy of J12b)
- Route: /expenses/trips/[id]
- Taps: “Summary” → H3-9; “Expenses” → H3-11; “Take out cash” → H3-14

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

### H3-11b · NEW
- Board: `docs/design/boards/H3-11b.png`
- Title: H3-11b · ★ NEW SCREEN · Japan: Expenses tab
- Route: /expenses/trips/[id]
- Taps: “Summary” → H3-6; “{{e.name}} {{e.cat}} {{e.amt}} {{e.how}}” → B10

### H3-19 · NEW
- Board: `docs/design/boards/H3-19.png`
- Title: H3-19 · ★ NEW SCREEN · EMPTY STATE · During a trip, nothing spent yet
- Route: /expenses/trips/[id]
- Taps: “Summary” → H3-19; “Expenses” → H3-11; “Add a cost” → H3-7; “Add expense” → CT2; “Take out cash” → H3-14

### H3-12 · redesigned
- Board: `docs/design/boards/H3-12.png`
- Title: H3-12 · Add an expense while away  (copy of J15)
- Route: /expenses/new (on a trip)
- Taps: “Date Today, 13 Dec” → PK1; “Trip 🇹🇼 Taiwan (from the date)” → PK2; “Paid with Cash” → PK2; “Paid from Taiwan trip” → PK2; “Add another” → H3-5; “Save” → H3-5

### H3-13 · redesigned
- Board: `docs/design/boards/H3-13.png`
- Title: H3-13 · Edit an expense on a trip  (copy of TripExpenseEdit)
- Route: /expenses/[id] (trip expense)
- Taps: “Date Sat 12 Dec” → PK1; “Trip 🇹🇼 Taiwan (from the date)” → PK2; “Paid with Cash” → PK2; “Paid from Taiwan trip” → PK2; “Delete” → H3-11; “Save” → H3-11

### H3-14 · redesigned
- Board: `docs/design/boards/H3-14.png`
- Title: H3-14 · Take out cash  (copy of TripCashOut)
- Route: /expenses/cash/new
- Taps: “Date Today, 13 Dec” → PK1; “Take out cash” → H3-5

### H3-15 · redesigned
- Board: `docs/design/boards/H3-15.png`
- Title: H3-15 · New trip: add stops as you go  (copy of FA4)
- Route: /expenses/trips/new
- Taps: “Add a stop” → H3-17; “Create trip” → H3-16

### H3-16 · redesigned
- Board: `docs/design/boards/H3-16.png`
- Title: H3-16 · One trip, with stops inside it  (copy of FA1)
- Route: /expenses/trips/[id]
- Taps: “Summary” → H3-16; “Add a stop” → H3-17; “Bangkok £312 1–6 Mar · 6 days £52 a day” → H3-18; “Chiang Mai £96 7–28 Mar · day 3 Now £32 a day” → H3-18; “Pai — Dates not set” → H3-17

### H3-17 · redesigned
- Board: `docs/design/boards/H3-17.png`
- Title: H3-17 · Add a stop  (copy of FA2)
- Route: /expenses/trips/[id]
- Taps: “Summary” → H3-17; “Done” → H3-16; “Add stop” → H3-16

### H3-18 · redesigned
- Board: `docs/design/boards/H3-18.png`
- Title: H3-18 · Tap a stop: that place's spending  (copy of FA3)
- Route: /expenses/trips/[id]
- Taps: 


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
- Canvas note: ♻ Reused (15 Dec): the leftover-cash card now uses the trip banner from B1 (border, “Decide ›”).

### H4-3 · redesigned
- Board: `docs/design/boards/H4-3.png`
- Title: H4-3 · Moved: confirmation  (copy of J19)
- Route: /expenses/trips/[id]
- Taps: “Summary” → H4-3; “Expenses” → H3-11

### H4-8 · redesigned
- Board: `docs/design/boards/H4-8.png`
- Title: H4-8 · Leftover cash: “What happened to it?”, Confirm + Decide later
- Route: /expenses/trips/[id]
- Taps: “Confirm” → H4-3c; “Decide later” → H4-2

### H4-3c · NEW
- Board: `docs/design/boards/H4-3c.png`
- Title: H4-3c · ★ NEW SCREEN · Cash kept: H4-3 with two green lines, left over moved and £30.35 cash kept, + toast (from LX8)
- Route: /expenses/trips/[id]
- Taps: “Summary” → H4-3; “Expenses” → H3-11

### H4-4 · redesigned
- Board: `docs/design/boards/H4-4.png`
- Title: H4-4 · Ended over budget  (copy of J17b)
- Route: /expenses/trips/[id]
- Taps: “Summary” → H4-4; “Expenses” → H3-11

### H4-5 · redesigned
- Board: `docs/design/boards/H4-5.png`
- Title: H4-5 · A past trip  (copy of J18)
- Route: /expenses/trips/[id]
- Taps: “Summary” → H4-5

### H4-5b · NEW
- Board: `docs/design/boards/H4-5b.png`
- Title: H4-5b · ★ NEW SCREEN · Taiwan, coming back later: H4-5 rows for the left over and the cash (from LX9)
- Route: /expenses/trips/[id]
- Taps: “Summary” → H4-3; “Expenses” → H3-11

### H4-9 · NEW
- Board: `docs/design/boards/H4-9.png`
- Title: H4-9 · ★ NEW SCREEN · EMPTY STATE · No past trips yet
- Route: /expenses/trips/[id]
- Taps: “Add a trip” → H1-3; “🇹🇼 Taiwan Day 10 of 43 · £312.40 spent £23.17 today” → H3-5; “🇯🇵 Japan 4–18 Apr · saved £800 of £2,000 In 112 days” → H2-2

### H4-6 · redesigned
- Board: `docs/design/boards/H4-6.png`
- Title: H4-6 · Trip ⋯ menu  (copy of J20)
- Route: /expenses/trips/[id]
- Taps: “Summary” → H4-6; “Done” → H3-5; “Edit name and dates” → H4-10; “Change the budget” → H4-10; “Add an expense from before the trip” → CT2; “Delete trip” → H4-7

### H4-6b · NEW
- Board: `docs/design/boards/H4-6b.png`
- Title: H4-6b · ★ NEW SCREEN · Japan: trip ⋯ menu
- Route: /expenses/trips/[id]
- Taps: “Summary” → H4-6b; “Done” → H3-6; “Edit name and dates” → H4-10b; “Change the budget” → H4-10b; “Add an expense from before the trip” → CT2j; “Delete trip” → H4-7

### H4-10 · redesigned
- Board: `docs/design/boards/H4-10.png`
- Title: H4-10 · Edit trip: Taiwan
- Route: /expenses/trips/[id]
- Taps: “Flights Paid from the pot before you left £700 ✓ Paid” → H1-12; “Stay Paid from the pot before you left £600 ✓ Paid” → H1-12; “Add a cost” → H1-11; “Save changes” → H3-5

### H4-10b · NEW
- Board: `docs/design/boards/H4-10b.png`
- Title: H4-10b · ★ NEW SCREEN · Edit trip: Japan
- Route: /expenses/trips/[id]
- Taps: “Flights Booked and paid £500 Booked ✓” → H1-12; “Add a cost” → H1-11; “Save changes” → H3-6

### H4-7 · redesigned
- Board: `docs/design/boards/H4-7.png`
- Title: H4-7 · Delete trip?  (copy of J21)
- Route: /expenses/trips/[id]
- Taps: “Delete trip” → H1-2; “Keep it” → H3-5


## H5 · Trips: the spending chart for any length (example trips to show the chart, not in this user's Trips list)

### H5-1 · redesigned
- Board: `docs/design/boards/H5-1.png`
- Title: H5-1 · Long trip: one bar per week  (copy of ChartWeeks)
- Route: /expenses/trips/[id]
- Taps: 
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Trips longer than 6 weeks show one bar per week. Each bar is that week's average per day, so the short first and last weeks (4 and 3 days) aren't unfairly small.

### H5-2 · redesigned
- Board: `docs/design/boards/H5-2.png`
- Title: H5-2 · Tap a week: its days  (copy of ChartWeek)
- Route: /expenses/trips/[id]
- Taps: “Done” → H5-1; “See this week's expenses” → H3-11

### H5-3 · redesigned
- Board: `docs/design/boards/H5-3.png`
- Title: H5-3 · During a long trip  (copy of ChartWeeksDuring)
- Route: /expenses/trips/[id]
- Taps: 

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

### H5-6 · redesigned
- Board: `docs/design/boards/H5-6.png`
- Title: H5-6 · One huge day, empty days, a refund  (copy of ChartOutlier)
- Route: /expenses/trips/[id]
- Taps: 
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN One very big day would squash the rest flat, so the scale stops at about 3× the average. That bar gets a break mark and its amount on top. Days with £0 get a stub, so they read as nothing spent, not missing.


## I · Settings

### I1 · redesigned
- Board: `docs/design/boards/I1.png`
- Title: I1 · Settings, with Home time zone (21 Dec)
- Route: /settings
- Taps: “Budget dates Payday, moved for weekends and bank holidays 24” → I6; “Home time zone When your budget days start and end UK time” → I9; “Language and currency English · £ Pound” → I2; “Appearance Light or dark System” → I8; “Recurring payments Bills and subscriptions 7” → E2; “Trips Spending while you're away 5” → H1-2; “Account Email, download your data, delete” → I3; “Privacy What we keep and what Claude reads” → I4; “Help and feedback How things work, tell us what you think” → I5; “Sign out” → A1; “Expenses” → B1; “Budget” → D1

### I6 · redesigned
- Board: `docs/design/boards/I6.png`
- Title: I6 · ✓ DECIDED 21 Dec · Budget dates: payday moves for weekends, UK bank holidays and December
- Route: /settings (Budget dates)
- Taps: “Weekend or bank holiday Day before” → I6s; “Save” → I1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Decided 21 Dec. You give the usual payday once (the 24th); Pocket moves it when it lands on a weekend or a UK bank holiday, stepping back to the last working day (a bank holiday after a weekend goes back to the Friday). Bank holidays come from GOV.UK’s official list for your part of the UK (England and Wales, Scotland or Northern Ireland differ): fetch it regularly and keep a stored copy, as it only runs a year or two ahead. Months paid on another day, like December on the 20th, are added once and follow the same rule. The line at the bottom says what the next date is and why. A non-UK budget (TWD) only moves for weekends.

### I6s · NEW
- Board: `docs/design/boards/I6s.png`
- Title: I6s · ✓ DECIDED 21 Dec · If payday isn’t a working day: day before / after / don’t move
- Route: /settings (Budget dates, non-working day sheet)
- Taps: “Weekend or bank holiday Day before” → I6s; “Save” → I1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Decided 21 Dec. From “Weekend or bank holiday” on I6. Same sheet and rows as the period picker (B9); each choice shows what it does to the next payday.

### I9 · NEW
- Board: `docs/design/boards/I9.png`
- Title: I9 · ✓ DECIDED 21 Dec · Home time zone picker (from I1)
- Route: /settings (Home time zone)
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Decided 21 Dec. Opened from Home time zone in Settings (I1). Same list picker as Appearance (I8). Your current zone first, the phone’s zone second when it’s different, then search. Budget days, “today” and the calendar follow this zone; it never changes on its own.

### I2 · NEW
- Board: `docs/design/boards/I2.png`
- Title: I2 · ★ NEW SCREEN · Language and currency
- Route: /settings (Language and currency)
- Taps: “Home currency £ Pound sterling” → PK2

### I8 · NEW
- Board: `docs/design/boards/I8.png`
- Title: I8 · ★ NEW SCREEN · Appearance: System (default) / Light / Dark, on the list picker (PK2)
- Route: /settings (Appearance) — ThemeChooser
- Canvas note: ★ NEW SCREEN (15 Dec): Appearance, opened from the new Settings row on I1. System follows the phone; Light and Dark stay put.

### I3 · NEW
- Board: `docs/design/boards/I3.png`
- Title: I3 · ★ NEW SCREEN · Account: export and delete
- Route: /settings (Account)
- Taps: 

### I3d · NEW
- Board: `docs/design/boards/I3d.png`
- Title: I3d · ✓ DECIDED 21 Dec · Data downloaded: toast, no Undo (from I3)
- Route: /settings (Account, downloaded toast)
- Taps: 
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Decided 21 Dec (TS1). After Download my data. The file lands outside the app, so a short toast with no Undo (4 s) says where it went.

### I4 · NEW
- Board: `docs/design/boards/I4.png`
- Title: I4 · ★ NEW SCREEN · Privacy
- Route: /privacy
- Taps: 

### I5 · NEW
- Board: `docs/design/boards/I5.png`
- Title: I5 · ★ NEW SCREEN · Help and feedback
- Route: /settings/feedback
- Taps: “Send” → I1


## MX · Decided 16 Dec: + menu keeps C1’s order (R41); ⋯ menu rows 44 (R79); switch off and empty checkbox in Field grey (R74, DS2); selected tab icon filled on every screen and moves as MX7 (R80, DS4); icon sheet Done as text with a 44 × 64 tap area, all 45 icons (D6).

### DS1 · reference
- Board: `docs/design/boards/DS1.png`
- Title: DS1 · Foundations: colour, type, radius, shadow, money and words
- Route: design system reference
- Taps: “C12” → C12; “C2” → C2; “C3” → C3; “C7” → C7; “C8” → C8; “C9” → C9; “CT12” → CT12; “CT2” → CT2; “CT2j” → CT2j; “D13” → D13; “D8” → D8; “D9” → D9; “D9d” → D9d; “D9s” → D9s; “A4” → A4; “B1” → B1; “B13” → B13; “B2” → B2; “B3” → B3; “B4” → B4; “B6” → B6; “C1” → C1; “CT1” → CT1; “D1” → D1; “D10” → D10; “D11” → D11; “D1b” → D1b; “B7e” → B7e; “F1” → F1; “A3” → A3; “B11” → B11; “B12” → B12; “B5” → B5; “B8” → B8; “B9” → B9; “C13” → C13; “CT13” → CT13; “H3-5” → H3-5; “H4-2” → H4-2

### DS2 · reference
- Board: `docs/design/boards/DS2.png`
- Title: DS2 · Actions and controls: buttons, icon buttons, segmented, pills, switch, radio, checkbox
- Route: design system reference
- Taps: “A2” → A2; “A3” → A3; “A3b” → A3b; “B10” → B10; “C11” → C11; “C13” → C13; “C14” → C14; “C16” → C16; “C17” → C17; “CT11” → CT11; “CT13” → CT13; “CT14” → CT14; “D10” → D10; “D13” → D13; “B11” → B11; “A4” → A4; “D11” → D11; “B1” → B1; “B13” → B13; “B2” → B2; “B3” → B3; “B4” → B4; “B6” → B6; “B7e” → B7e; “B8” → B8; “B9” → B9; “C1” → C1; “C10” → C10; “C10b” → C10b; “B12” → B12; “B5” → B5; “C12” → C12; “CT12” → CT12; “D1” → D1; “H3-16” → H3-16; “H1-13” → H1-13; “E1” → E1; “H1-10” → H1-10; “H1-11” → H1-11; “H1-12” → H1-12; “H1-3” → H1-3; “H1-4” → H1-4; “H1-5” → H1-5; “H1-6” → H1-6; “H1-7” → H1-7; “H1-8” → H1-8; “H1-9” → H1-9; “H3-15” → H3-15; “H4-10” → H4-10; “H4-10b” → H4-10b; “D12” → D12; “D1b” → D1b; “D1c” → D1c; “D2” → D2; “D3” → D3; “D9” → D9

### DS3 · reference
- Board: `docs/design/boards/DS3.png`
- Title: DS3 · Cards, rows and feedback: summary card, option row, list row, picker, input, bars, tips, toast
- Route: design system reference
- Taps: “A4” → A4; “B1” → B1; “B13” → B13; “B2” → B2; “B3” → B3; “B4” → B4; “B6” → B6; “C1” → C1; “CT1” → CT1; “D1” → D1; “D10” → D10; “D11” → D11; “D13” → D13; “D1b” → D1b; “D1i” → D1i; “D1c” → D1c; “D2” → D2; “E4” → E4; “D9” → D9; “D9s” → D9s; “H4-2” → H4-2; “H4-8” → H4-8; “D9c” → D9c; “D9r” → D9r; “D8” → D8; “H4-3” → H4-3; “H4-3c” → H4-3c; “H4-5” → H4-5; “H4-5b” → H4-5b; “D1t” → D1t; “SL1” → SL1; “SL2” → SL2; “SL3” → SL3; “A3” → A3; “B5” → B5; “B7e” → B7e; “B8” → B8; “B9” → B9; “C16” → C16; “D3” → D3; “H3-11” → H3-11; “H3-11b” → H3-11b; “I1” → I1; “B1s” → B1s; “H3-11s” → H3-11s; “A2” → A2; “A3b” → A3b; “B10” → B10; “C13” → C13; “C14” → C14; “C2” → C2; “C3” → C3; “C7” → C7; “C8” → C8; “C9” → C9; “CT13” → CT13; “CT14” → CT14; “CT2” → CT2; “CT2j” → CT2j; “CT12” → CT12; “C12” → C12; “D12” → D12; “F1” → F1; “F2” → F2; “G1” → G1; “G2” → G2; “G6” → G6; “H2-2” → H2-2; “H3-16” → H3-16; “H3-17” → H3-17; “H3-19” → H3-19; “C17” → C17

### DS4 · reference
- Board: `docs/design/boards/DS4.png`
- Title: DS4 · Navigation and screen patterns: nav, headers, sheet, the seven screen types
- Route: design system reference
- Taps: “A4” → A4; “B1” → B1; “B11” → B11; “B13” → B13; “B2” → B2; “B3” → B3; “B4” → B4; “B5” → B5; “B6” → B6; “B7e” → B7e; “B8” → B8; “B9” → B9; “C1” → C1; “C15” → C15; “A2” → A2; “A3” → A3; “A3b” → A3b; “B10” → B10; “B12” → B12; “C11” → C11; “C12” → C12; “C13” → C13; “C14” → C14; “C16” → C16; “C17” → C17; “CT11” → CT11; “CT12” → CT12; “C2” → C2; “C3” → C3; “C7” → C7; “C8” → C8; “C9” → C9; “CT14” → CT14; “CT2” → CT2; “CT2j” → CT2j; “D4” → D4; “PK1” → PK1; “PK2” → PK2; “D1” → D1; “F1” → F1; “G1” → G1; “I1” → I1; “D3” → D3; “E7” → E7; “F3” → F3; “G2” → G2; “E8” → E8; “H4-10” → H4-10; “D9” → D9; “H4-2” → H4-2; “H4-8” → H4-8; “D13” → D13; “D9d” → D9d; “F6b” → F6b; “H3-5” → H3-5; “H2-1” → H2-1; “H3-11” → H3-11; “B1s” → B1s; “CT13” → CT13; “H3-11s” → H3-11s; “D11” → D11; “F7” → F7; “H1-1” → H1-1

### PK1 · NEW
- Board: `docs/design/boards/PK1.png`
- Title: PK1 · ★ NEW SCREEN · Date picker sheet: every Date, Next payday and Next payment row opens it
- Route: shared date picker sheet
- Canvas note: ℹ One date sheet for the whole app (PK1), built from the bottom sheet (DS4), pills (DS2) and the primary button. Today has a ring; the picked day is filled. Today and Yesterday as quick picks. Done goes back to where you came from.

### PK2 · NEW
- Board: `docs/design/boards/PK2.png`
- Title: PK2 · ★ NEW SCREEN · TEMPLATE · List picker sheet: every “pick one” row opens it (example: Paid from)
- Route: shared list picker sheet
- Canvas note: ℹ TEMPLATE (15 Dec): same sheet, other options. Paid from: Spending money, Taiwan trip, Japan trip, Emergency savings, Investment. Paid with: Card, Cash. Trip: 🇹🇼 Taiwan, Not in a trip. How often: Every week, Every 2 weeks, Every month, Every 3 months, Every year. Category: the 7 categories. Pays off a debt: No, or one of your debts. Home currency: £ Pound sterling and others. Import columns (C16): the columns found in the file.

### DS8 · reference
- Board: `docs/design/boards/DS8.png`
- Title: DS8 · Rules (15 Dec): every product, money, design, copy and process rule, numbered R1–R118
- Route: design system reference
- Taps: “C13” → C13; “CT13” → CT13; “H3-12” → H3-12; “H3-13” → H3-13; “H3-14” → H3-14; “D1” → D1; “D1t” → D1t; “D2” → D2; “D1b” → D1b; “D1c” → D1c; “E4” → E4; “D1i” → D1i; “D4” → D4; “D7” → D7; “D8” → D8; “F1” → F1; “F6” → F6; “A3b” → A3b; “I6” → I6; “E1” → E1; “D13” → D13; “D10” → D10; “D3” → D3; “E7” → E7; “F3” → F3; “D3e” → D3e; “D9” → D9; “D9s” → D9s; “H4-2” → H4-2; “H4-8” → H4-8; “D9c” → D9c; “H4-3c” → H4-3c; “D9r” → D9r; “H4-5b” → H4-5b; “H2-1” → H2-1; “H3-5” → H3-5; “H4-1” → H4-1; “H4-4” → H4-4; “H4-10” → H4-10; “CT12” → CT12; “CT2” → CT2; “H3-11s” → H3-11s; “C2” → C2; “C9” → C9; “CT1” → CT1; “CT6” → CT6; “H2-4” → H2-4; “CT2j” → CT2j; “H3-1” → H3-1; “H3-2” → H3-2; “H3-3” → H3-3; “H1-4” → H1-4; “H1-7” → H1-7; “H5-1” → H5-1; “H5-6” → H5-6; “B1” → B1; “E2” → E2; “E5” → E5; “E8” → E8; “E6” → E6; “E6y” → E6y; “E6n” → E6n; “E3” → E3; “C1” → C1; “B10” → B10; “C7” → C7; “C4” → C4; “C6” → C6; “CT4” → CT4; “H3-11” → H3-11; “H3-11b” → H3-11b; “C10” → C10; “C14” → C14; “C12” → C12; “C11” → C11; “B1s” → B1s; “CT11” → CT11; “C17” → C17; “F2” → F2; “F6b” → F6b; “D9d” → D9d; “H2-2” → H2-2; “H2-3” → H2-3; “C10b” → C10b; “G1” → G1; “G6” → G6; “I1” → I1; “I8” → I8; “I3” → I3; “I5” → I5; “C16” → C16; “DS4” → DS4; “H3-10” → H3-10; “PK1” → PK1; “PK2” → PK2; “DS7” → DS7; “DS5” → DS5; “SL1” → SL1; “SL2” → SL2; “SL3” → SL3; “DS3” → DS3; “A1” → A1; “A1a” → A1a; “I2” → I2; “A1b” → A1b; “A2” → A2; “A2a” → A2a; “A5” → A5; “A6” → A6; “A7” → A7

### DS9 · reference
- Board: `docs/design/boards/DS9.png`
- Title: DS9 · Flows & triggers (15 Dec): date and event triggers, and each flow step by step
- Route: design system reference
- Taps: “D1b” → D1b; “D9” → D9; “D9c” → D9c; “D8” → D8; “D1c” → D1c; “D10” → D10; “D13” → D13; “B1” → B1; “B3” → B3; “D1” → D1; “E6” → E6; “E6y” → E6y; “E6n” → E6n; “E3” → E3; “E4” → E4; “H3-4” → H3-4; “H1-3” → H1-3; “H3-1” → H3-1; “H3-2” → H3-2; “H3-3” → H3-3; “CT1” → CT1; “H3-19” → H3-19; “H3-9” → H3-9; “H3-10” → H3-10; “C10” → C10; “H2-3” → H2-3; “C10b” → C10b; “H4-1” → H4-1; “H4-2” → H4-2; “H4-4” → H4-4; “H4-3” → H4-3; “H4-5” → H4-5; “H4-8” → H4-8; “H4-3c” → H4-3c; “A1b” → A1b; “A5” → A5; “A6” → A6; “A7” → A7; “A2” → A2; “A3” → A3; “A3b” → A3b; “C17” → C17; “C11” → C11; “C2” → C2; “A4” → A4; “B11” → B11; “B12” → B12; “B13” → B13; “D11” → D11; “D12” → D12; “E5” → E5; “F7” → F7; “G6” → G6; “H1-1” → H1-1; “H2-4” → H2-4; “H4-9” → H4-9; “A1” → A1; “A1a” → A1a; “PK1” → PK1; “A2a” → A2a; “D4” → D4; “C1” → C1; “I1” → I1; “SL1” → SL1; “SL2” → SL2; “SL3” → SL3; “B2” → B2; “B6” → B6; “B7e” → B7e; “B8” → B8; “B9” → B9; “B5” → B5; “B10” → B10; “H1-2” → H1-2; “C16” → C16; “C3” → C3; “C4” → C4; “C5” → C5; “C6” → C6; “C7” → C7; “C8” → C8; “C9” → C9; “F4” → F4; “C12” → C12; “C13” → C13; “C14” → C14; “B1s” → B1s; “PK2” → PK2; “CT2” → CT2; “CT4” → CT4; “CT6” → CT6; “H3-11” → H3-11; “CT11” → CT11; “CT12” → CT12; “CT13” → CT13; “CT14” → CT14; “H3-11s” → H3-11s; “CT2j” → CT2j; “H3-11b” → H3-11b; “D1t” → D1t; “D1i” → D1i; “E1” → E1; “D3” → D3; “D3e” → D3e; “D2” → D2; “D7” → D7; “D5” → D5; “D6” → D6; “F1” → F1; “G1” → G1; “D9s” → D9s; “D9d” → D9d; “D9r” → D9r; “E2” → E2; “E7” → E7; “E8” → E8; “H3-5” → H3-5; “H2-2” → H2-2; “F6” → F6; “F6b” → F6b; “F3” → F3; “F2” → F2; “G3” → G3; “G4” → G4; “G5” → G5; “G2” → G2; “H1-4” → H1-4; “H1-5” → H1-5; “H1-6” → H1-6; “H1-7” → H1-7; “H1-8” → H1-8; “H3-15” → H3-15; “H1-9” → H1-9; “H1-10” → H1-10; “H1-11” → H1-11; “H1-12” → H1-12; “H1-13” → H1-13; “H2-1” → H2-1; “H3-13” → H3-13; “H3-14” → H3-14; “H4-10” → H4-10; “H4-6” → H4-6; “H3-12” → H3-12; “H3-6” → H3-6; “H3-7” → H3-7; “H3-8” → H3-8; “H3-16” → H3-16; “H3-18” → H3-18; “H3-17” → H3-17; “H3-5n” → H3-5n; “H5-1” → H5-1; “H5-6” → H5-6; “H5-2” → H5-2; “H4-5b” → H4-5b; “H4-6b” → H4-6b; “H4-10b” → H4-10b; “H4-7” → H4-7; “I6” → I6; “I2” → I2; “I8” → I8; “I3” → I3; “I4” → I4; “I5” → I5

### SL1 · NEW
- Board: `docs/design/boards/SL1.png`
- Title: SL1 · ★ NEW SCREEN · Skeleton: Expenses loading
- Route: /expenses loading (loading.tsx)
- Taps: “Trips” → H1-2; “Analytics” → B7e; “Budget” → D1; “Settings” → I1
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

### MX7 · redesigned
- Board: `docs/design/boards/MX7.png`
- Title: MX7 · ✓ DECIDED (16 Dec) · Selected tab motion: C, slide + pop + press (tap to try); the build follows this board
- Route: — (the bottom nav on every tab screen)

### RL1 · reference
- Board: `docs/design/boards/RL1.png`
- Title: RL1 · ✓ DECIDED 16 Dec: A · running low = at your pace the pot runs out before the trip ends (from day 3); rule R30
- Route: — decision reference (R30), not a screen

### DS5 · reference
- Board: `docs/design/boards/DS5.png`
- Title: DS5 · Change log (15 Dec): everything updated tonight, linked
- Route: design system reference
- Taps: “A1” → A1; “A1a” → A1a; “A1b” → A1b; “A2” → A2; “A2a” → A2a; “A5” → A5; “A6” → A6; “A7” → A7; “D9” → D9; “D9s” → D9s; “D9c” → D9c; “D9r” → D9r; “D1b” → D1b; “D8” → D8; “D1c” → D1c; “H4-2” → H4-2; “H4-8” → H4-8; “H4-3c” → H4-3c; “H4-5b” → H4-5b; “D3” → D3; “D3e” → D3e; “D1” → D1; “D1i” → D1i; “D2” → D2; “E4” → E4; “I1” → I1; “I8” → I8; “D1t” → D1t; “B1” → B1; “F6” → F6; “F6b” → F6b; “D9d” → D9d; “C2” → C2; “C11” → C11; “C13” → C13; “CT1” → CT1; “CT2” → CT2; “CT13” → CT13; “CT2j” → CT2j; “H2-4” → H2-4; “CT11” → CT11; “CT12” → CT12; “B1s” → B1s; “H3-11s” → H3-11s; “H3-11” → H3-11; “H3-5” → H3-5; “H4-10” → H4-10; “H4-1” → H4-1; “H4-3” → H4-3; “H4-4” → H4-4; “E7” → E7; “F3” → F3; “Moments” → Moments; “PK1” → PK1; “PK2” → PK2; “H3-12” → H3-12; “H2-1” → H2-1; “H4-6b” → H4-6b; “H3-16” → H3-16; “H3-11b” → H3-11b; “H5-2” → H5-2; “I3” → I3; “I4” → I4; “I5” → I5; “C16” → C16; “E6” → E6; “E6y” → E6y; “E6n” → E6n; “D1o” → D1o; “D2o” → D2o; “D13o” → D13o; “D10” → D10; “ST1c” → ST1c; “ST1d” → ST1d; “ST1e” → ST1e; “B1q” → B1q; “B10q” → B10q; “B7e” → B7e; “B7f” → B7f; “B7g” → B7g; “B8” → B8; “B9” → B9; “D1w” → D1w; “DP” → DP; “I9” → I9; “FX3” → FX3; “TS1” → TS1; “TS2” → TS2; “TS3” → TS3; “B1d” → B1d; “D1r” → D1r; “D1m” → D1m; “I3d” → I3d; “C10s” → C10s; “C10” → C10; “C2n” → C2n; “D8s” → D8s; “D8b” → D8b; “D8e” → D8e; “D8z” → D8z; “I6” → I6; “I6s” → I6s; “D8m” → D8m; “D8d” → D8d; “D10n” → D10n; “D13” → D13; “D13p” → D13p; “FA1” → FA1; “FA2” → FA2; “H3-10” → H3-10; “A2p” → A2p; “B2” → B2; “B3” → B3; “B4” → B4; “B6” → B6; “B13” → B13; “C1” → C1; “E3” → E3; “H3-1” → H3-1; “A4” → A4; “FX4” → FX4; “DS4” → DS4; “MX7” → MX7; “DS2” → DS2; “SL1” → SL1; “SL2” → SL2; “SL3” → SL3; “DS3” → DS3; “DS8” → DS8; “DS9” → DS9; “DS1” → DS1; “C4” → C4; “E8” → E8; “C14” → C14; “C9” → C9; “F1” → F1; “B5” → B5; “E1” → E1; “D4” → D4; “B11” → B11; “H1-10” → H1-10; “DS7” → DS7; “DK-B1” → DK-B1; “DK-D9” → DK-D9; “DK-C2” → DK-C2; “I2” → I2

### DS6 · reference
- Board: `docs/design/boards/DS6.png`
- Title: DS6 · To align: near-duplicate components to choose between (flagged, not changed)
- Route: design system reference
- Taps: “B1” → B1; “D13” → D13; “F6b” → F6b; “H4-10” → H4-10; “H3-5” → H3-5; “D3” → D3; “C13” → C13; “A4” → A4; “B11” → B11; “B12” → B12; “D11” → D11; “D12” → D12; “C2” → C2; “D4” → D4; “D5” → D5; “B7e” → B7e; “D1” → D1; “B5” → B5; “D9” → D9; “F1” → F1; “H3-11” → H3-11; “CT13” → CT13; “H3-16” → H3-16; “E1” → E1; “D10” → D10; “F3” → F3; “A2” → A2; “H1-10” → H1-10; “C17” → C17


## DK · Dark mode (decided 15 Dec): 32 screens shown in dark; the rest follow the same tokens

### DS7 · reference
- Board: `docs/design/boards/DS7.png`
- Title: DS7 · Dark mode (decided 15 Dec): tokens, contrast checks and accessibility
- Route: design system reference
- Taps: “DK-B1” → DK-B1; “DK-PK1” → DK-PK1; “DK-D1t” → DK-D1t; “I8” → I8; “DK-D9” → DK-D9; “DK-C2” → DK-C2; “DK-H4-8” → DK-H4-8; “DK-D1b” → DK-D1b; “DK-C13” → DK-C13; “DK-D1” → DK-D1; “DK-F1” → DK-F1
- Canvas note: ℹ How this was made: every colour on these screens was swapped by role using DS7’s tokens (backgrounds, text, borders, shadows, icon strokes and the colours set in code), so the same converter can produce every screen. Yellow design notes stay light on purpose: they aren’t part of the app.

### DK-A1 · reference
- Board: `docs/design/boards/DK-A1.png`
- Title: DK-A1 · Dark · ★ NEW SCREEN · Sign in
- Route: dark version of A1
- Taps: “English” → A1a; “Continue with Google” → A1b

### DK-B1 · reference
- Board: `docs/design/boards/DK-B1.png`
- Title: DK-B1 · Dark · Expenses home: labelled Trips button, amount grid, Coming up  (copy of Rec1a)
- Route: dark version of B1
- Taps: “Trips” → H1-2; “Analytics” → B7e; “24 Nov – 23 Dec” → B6; “Spent” → FX4s; “24 £42” → B2; “25 £12” → B2; “26” → B13; “27 £86” → B2; “28 £23” → B2; “29” → B13; “30 £16” → B2; “1 Dec £950” → B2; “2 £31” → B2; “3” → B13; “4 £65” → B2; “5 £32” → B2; “6 £128” → B2; “7 £18” → B2; “8 £10” → B2; “9 £54” → B2; “10 £12” → B2; “11” → B13; “12 £42” → B2; “14” → B3; “15 £12” → B3; “16” → B3; “17” → B3; “18 £35” → B3; “19” → B3; “20 £11” → B3; “21” → B3; “22 £25” → B3; “23 £40” → B3; “See all” → B5; “Pret A Manger Eating out & Socialising £6.40 Card” → DK-B10; “Sainsbury's Grocery £41.80 Card” → DK-B10; “Waitrose Grocery £12.50 Card” → DK-B10; “Uniqlo Shopping £54.30 Card” → DK-B10; “Costa Coffee Eating out & Socialising £9.60 Card” → DK-B10; “TfL Transport £18.00 Card” → DK-B10; “See all” → DK-E1; “Spotify Due Tue 15 Dec £11.99” → E7; “Gym Due Fri 18 Dec £35.00” → E7; “Netflix Due Sun 20 Dec £10.99” → E7; “Phone Due Tue 22 Dec £25.00” → E7; “Clearpay · Zara Due Wed 23 Dec £40.00” → E7; “Budget” → DK-D1; “Settings” → DK-I1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Decided: the header loses its unlabelled recurring icon. The way in is See all in the Coming up header, the same pattern as other sections. The total left to pay sits under the title, so the list has no summary row repeating it.

### DK-B1d · reference
- Board: `docs/design/boards/DK-B1d.png`
- Title: DK-B1d · Dark · ✓ DECIDED 21 Dec · Expense deleted: back on Expenses, toast with Undo (from B10)
- Route: dark version of B1d
- Taps: “Trips” → H1-2; “Analytics” → B7e; “24 Nov – 23 Dec” → B6; “Spent” → FX4s; “24 £42” → B2; “25 £12” → B2; “26” → B13; “27 £86” → B2; “28 £23” → B2; “29” → B13; “30 £16” → B2; “1 Dec £950” → B2; “2 £31” → B2; “3” → B13; “4 £65” → B2; “5 £32” → B2; “6 £128” → B2; “7 £18” → B2; “8 £10” → B2; “9 £54” → B2; “10” → B13; “11” → B13; “12 £42” → B2; “14” → B3; “15 £12” → B3; “16” → B3; “17” → B3; “18 £35” → B3; “19” → B3; “20 £11” → B3; “21” → B3; “22 £25” → B3; “23 £40” → B3; “See all” → B5; “Pret A Manger Eating out & Socialising £6.40 Card” → B10; “Sainsbury's Grocery £41.80 Card” → B10; “Uniqlo Shopping £54.30 Card” → B10; “Costa Coffee Eating out & Socialising £9.60 Card” → B10; “TfL Transport £18.00 Card” → B10; “See all” → E1; “Spotify Due Tue 15 Dec £11.99” → E7; “Gym Due Fri 18 Dec £35.00” → E7; “Netflix Due Sun 20 Dec £10.99” → E7; “Phone Due Tue 22 Dec £25.00” → E7; “Clearpay · Zara Due Wed 23 Dec £40.00” → E7; “Undo” → B10; “Budget” → D1; “Settings” → I1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Decided: the header loses its unlabelled recurring icon. The way in is See all in the Coming up header, the same pattern as other sections. The total left to pay sits under the title, so the list has no summary row repeating it.

### DK-B1s · reference
- Board: `docs/design/boards/DK-B1s.png`
- Title: DK-B1s · Dark · ★ NEW SCREEN · Saved by voice at home: back on Expenses (B1) with the saved toast (replaces C15) · ♻ co
- Route: dark version of B1s
- Taps: “Trips” → H1-2; “Analytics” → B7e; “24 Nov – 23 Dec” → B6; “Spent” → FX4s; “24 £42” → B2; “25 £12” → B2; “26” → B13; “27 £86” → B2; “28 £23” → B2; “29” → B13; “30 £16” → B2; “1 Dec £950” → B2; “2 £31” → B2; “3” → B13; “4 £65” → B2; “5 £32” → B2; “6 £128” → B2; “7 £18” → B2; “8 £10” → B2; “9 £54” → B2; “10 £12” → B2; “11” → B13; “12 £137” → B2; “14” → B3; “15 £12” → B3; “16” → B3; “17” → B3; “18 £35” → B3; “19” → B3; “20 £11” → B3; “21” → B3; “22 £25” → B3; “23 £40” → B3; “See all” → B5; “Pret A Manger Eating out & Socialising £6.40 Card” → DK-B10; “Tesco Grocery £34.20 Card” → DK-B10; “Pret Eating out & Socialising £6.95 Card” → DK-B10; “Uber home Transport £14.20 Card” → DK-B10; “Cinema Eating out & Socialising £24.00 Card” → DK-B10; “Popcorn Eating out & Socialising £6.50 Card” → DK-B10; “Boots Health and fitness £8.99 Card” → DK-B10; “Sainsbury's Grocery £41.80 Card” → DK-B10; “Waitrose Grocery £12.50 Card” → DK-B10; “Uniqlo Shopping £54.30 Card” → DK-B10; “Costa Coffee Eating out & Socialising £9.60 Card” → DK-B10; “TfL Transport £18.00 Card” → DK-B10; “See all” → DK-E1; “Spotify Due Tue 15 Dec £11.99” → E7; “Gym Due Fri 18 Dec £35.00” → E7; “Netflix Due Sun 20 Dec £10.99” → E7; “Phone Due Tue 22 Dec £25.00” → E7; “Clearpay · Zara Due Wed 23 Dec £40.00” → E7; “Budget” → DK-D1; “Settings” → DK-I1; “Undo” → DK-C13
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Decided: the header loses its unlabelled recurring icon. The way in is See all in the Coming up header, the same pattern as other sections. The total left to pay sits under the title, so the list has no summary row repeating it.

### DK-B10 · reference
- Board: `docs/design/boards/DK-B10.png`
- Title: DK-B10 · Dark · ★ NEW SCREEN · Tap an expense: view and edit it
- Route: dark version of B10
- Taps: “Date Thu 10 Dec” → DK-PK1; “Paid from Spending money” → PK2; “Delete” → DK-B1; “Save” → DK-B1

### DK-B7e · reference
- Board: `docs/design/boards/DK-B7e.png`
- Title: DK-B7e · Dark · ✓ DECIDED 21 Dec · Analytics: Everything, compared with last budget
- Route: dark version of B7e
- Taps: “Trips” → H1-2; “Budget” → D1; “Settings” → I1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Decided 21 Dec. Default view: Everything, the same total as Expenses “Spent” (FX4). Trip and fund spending sits in its real category, with the source on the second line. Each category shows its change since last budget: amber “more”, green “less”, grey “Same” or “Not last time”. “Everything ⌄” opens B7g. Needs and wants count budget spending only. No comparison on your first budget.

### DK-B7f · reference
- Board: `docs/design/boards/DK-B7f.png`
- Title: DK-B7f · Dark · ✓ DECIDED 21 Dec · Analytics: Budget only, compared with last budget
- Route: dark version of B7f
- Taps: “Trips” → H1-2; “Budget” → D1; “Settings” → I1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Decided 21 Dec. Budget only: £1,529.25, what Left to spend counts. Compared with last budget’s budget spending, so the change is the one you can act on when you set the next budget. The choice is remembered.

### DK-B7g · reference
- Board: `docs/design/boards/DK-B7g.png`
- Title: DK-B7g · Dark · ✓ DECIDED 21 Dec · Analytics: Count spending from (sheet)
- Route: dark version of B7g
- Taps: “Trips” → H1-2; “Budget” → D1; “Settings” → I1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Decided 21 Dec. Opened from “Everything ⌄” or “Budget only ⌄” in the Categories header. Same sheet and radio rows as the period picker (B9); tapping a row chooses it and closes the sheet. Each row shows its total. The choice is remembered.

### DK-C2 · reference
- Board: `docs/design/boards/DK-C2.png`
- Title: DK-C2 · Dark · Add manually: expense  (copy of AddForm)
- Route: dark version of C2
- Taps: “Date Today, 13 Dec” → DK-PK1; “{{o.label}} {{o.value}}” → PK2; “{{saveLabel}}” → DK-B1

### DK-C2n · reference
- Board: `docs/design/boards/DK-C2n.png`
- Title: DK-C2n · Dark · ✓ DECIDED 21 Dec · Netflix added by hand counts as the recurring payment, not added twice
- Route: dark version of C2n
- Taps: “Date Today, 13 Dec” → PK1; “Paid from Spending money” → PK2; “Save” → B1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Decided 21 Dec. When a manual expense matches a recurring payment (same name, amount within 10%, due within 2 days either side), saving it counts as that payment, so the automatic one isn’t added and it leaves Coming up. A tip says so, with “It’s a different payment” to keep both. Imports already warn about this; the form now does the same.

### DK-C10s · reference
- Board: `docs/design/boards/DK-C10s.png`
- Title: DK-C10s · Dark · ✓ DECIDED 21 Dec · Saving mid-budget asks where it’s from (PR #28 wording)
- Route: dark version of C10s
- Taps: “Expense” → C2; “Saving” → C10; “New fund” → F4; “Date Today, 13 Dec” → PK1; “Set aside £50.00” → F1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Decided 21 Dec, in the live app’s wording (PR #28). Setting money aside mid-budget asks where it’s from. “From this month’s spending money” (default) takes it off Left to spend, since budget and savings come from the same salary. “Money I already had” leaves the budget alone. It can’t take more than is left: past that, the form says so and picks “Money I already had”. Same on a trip’s Set aside (C10b, H2-3). Planned savings in the budget plan are unchanged: they already come off once. In the database this is the to_fund carry (0021_add_to_fund).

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
- Taps: “Budget dates Payday, moved for weekends and bank holidays 24” → I6; “Home time zone When your budget days start and end UK time” → I9; “Language and currency English · £ Pound” → I2; “Appearance Light or dark System” → I8; “Recurring payments Bills and subscriptions 7” → E2; “Trips Spending while you're away 5” → H1-2; “Account Email, download your data, delete” → I3; “Privacy What we keep and what Claude reads” → I4; “Help and feedback How things work, tell us what you think” → I5; “Sign out” → A1; “Expenses” → B1; “Budget” → D1

### DK-I9 · reference
- Board: `docs/design/boards/DK-I9.png`
- Title: DK-I9 · Dark · ✓ DECIDED 21 Dec · Home time zone picker (from I1)
- Route: dark version of I9
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Decided 21 Dec. Opened from Home time zone in Settings (I1). Same list picker as Appearance (I8). Your current zone first, the phone’s zone second when it’s different, then search. Budget days, “today” and the calendar follow this zone; it never changes on its own.

### DK-I3d · reference
- Board: `docs/design/boards/DK-I3d.png`
- Title: DK-I3d · Dark · ✓ DECIDED 21 Dec · Data downloaded: toast, no Undo (from I3)
- Route: dark version of I3d
- Taps: 
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Decided 21 Dec (TS1). After Download my data. The file lands outside the app, so a short toast with no Undo (4 s) says where it went.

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
- Taps: “Saving” → DK-F1; “Debts” → G1; “£1,529.25 of £3,886.23 spent from your budget” → DK-D1; “£189.86 a day · 11 days left” → D1i; “£122.98 in bills by 23 Dec 5 payments” → DK-E1; “Add category” → D4; “Housing £0.00 left £950 paid on 1 Dec” → DK-D3; “Grocery £87.57 left of £400” → DK-D3; “Eating out & Socialising £21.50 left of £160” → DK-D3; “Transport £58.00 left of £120” → DK-D3; “Shopping £65.70 left of £120” → DK-D3; “Health and fitness £40.00 left of £40 · nothing spent yet” → DK-D3; “Subscription £47.98 left £22.98 left to pay · Spotify, Netfl” → DK-D3; “Expenses” → DK-B1; “Settings” → DK-I1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Second way in: the Left to spend card ends with what is left to pay this budget; tapping it opens the same Recurring payments screen. Same numbers as the calendar.

### DK-D1w · reference
- Board: `docs/design/boards/DK-D1w.png`
- Title: DK-D1w · Dark · ✓ DECIDED 21 Dec · Savings waiting to be moved: a dot on the Saving tab (opens F1)
- Route: dark version of D1w
- Taps: “Saving” → F1; “Debts” → G1; “£189.86 a day · 11 days left” → D1i; “£122.98 in bills by 23 Dec 5 payments” → E1; “Add category” → D4; “Housing £0.00 left £950 paid on 1 Dec” → D3; “Grocery £87.57 left of £400” → D3; “Eating out & Socialising £21.50 left of £160” → D3; “Transport £58.00 left of £120” → D3; “Shopping £65.70 left of £120” → D3; “Health and fitness £40.00 left of £40 · nothing spent yet” → D3; “Subscription £47.98 left £22.98 left to pay · Spotify, Netfl” → D3; “Expenses” → B1; “Settings” → I1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Second way in: the Left to spend card ends with what is left to pay this budget; tapping it opens the same Recurring payments screen. Same numbers as the calendar.
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Decided 21 Dec. While this budget’s savings are waiting to be moved into funds, the Saving tab shows a small dot. Tapping it opens Saving, where the “£400.00 waiting to be moved · Move” card is (F1). The dot goes once it’s moved. No banner, no count.

### DK-D1m · reference
- Board: `docs/design/boards/DK-D1m.png`
- Title: DK-D1m · Dark · ✓ DECIDED 21 Dec · £12.40 moved to Eating out: toast with Undo (from D13o)
- Route: dark version of D1m
- Taps: “Saving” → F1; “Debts” → G1; “£186.78 a day · 11 days left” → D1i; “£122.98 in bills by 23 Dec 5 payments” → E1; “Add category” → D4; “Housing £0.00 left £950 paid on 1 Dec” → D3; “Grocery £87.57 left of £400” → D3; “Eating out & Socialising £0.00 left of £172.40” → D3; “Transport £58.00 left of £120” → D3; “Shopping £53.30 left of £107.60” → D3; “Health and fitness £40.00 left of £40 · nothing spent yet” → D3; “Subscription £47.98 left £22.98 left to pay · Spotify, Netfl” → D3; “Undo” → D13o; “Expenses” → B1; “Settings” → I1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Decided 21 Dec (TS1). After “Move £12.40” on D13o. Eating out is back to £0.00 left of £172.40, Shopping is £53.30 left of £107.60, and the pill goes back to On track. Left to spend doesn’t change: money moved between categories. Undo moves it back.

### DK-D1r · reference
- Board: `docs/design/boards/DK-D1r.png`
- Title: DK-D1r · Dark · ✓ DECIDED 21 Dec · Grocery removed from this budget: toast with Undo (from D2)
- Route: dark version of D1r
- Taps: “Saving” → F1; “Debts” → G1; “£197.81 a day · 11 days left” → D1i; “£122.98 in bills by 23 Dec 5 payments” → E1; “Add category” → D4; “Housing £0.00 left £950 paid on 1 Dec” → D3; “Eating out & Socialising £21.50 left of £160” → D3; “Transport £58.00 left of £120” → D3; “Shopping £65.70 left of £120” → D3; “Health and fitness £40.00 left of £40 · nothing spent yet” → D3; “Subscription £47.98 left £22.98 left to pay · Spotify, Netfl” → D3; “Undo” → D2; “Expenses” → B1; “Settings” → I1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Second way in: the Left to spend card ends with what is left to pay this budget; tapping it opens the same Recurring payments screen. Same numbers as the calendar.

### DK-D3 · reference
- Board: `docs/design/boards/DK-D3.png`
- Title: DK-D3 · Dark · ★ NEW SCREEN · Tap a category: its own screen · TEMPLATE: same layout for every row
- Route: dark version of D3
- Taps: “Add expense” → DK-C2; “See all 9 expenses” → D3e

### DK-D1b · reference
- Board: `docs/design/boards/DK-D1b.png`
- Title: DK-D1b · Dark · Payday: “Action required” pill on “Last budget ended”, Review opens D9
- Route: dark version of D1b
- Taps: “Saving” → DK-F1; “Debts” → G1; “Action required Last budget ended £373.83 left over Review” → DK-D9; “£86.03 a day · 31 days left” → D1i; “£1,072.98 in bills by 23 Jan 6 payments” → DK-E1; “Add category” → D4; “Housing £950.00 left of £950 · rent due 1 Jan” → DK-D3; “Grocery £400.00 left of £400” → DK-D3; “Eating out & Socialising £160.00 left of £160” → DK-D3; “Transport £120.00 left of £120” → DK-D3; “Shopping £120.00 left of £120” → DK-D3; “Health and fitness £40.00 left of £40” → DK-D3; “Subscription £60.00 left £60 to pay · Spotify, Netflix” → DK-D3; “Expenses” → DK-B1; “Settings” → DK-I1

### DK-D9 · reference
- Board: `docs/design/boards/DK-D9.png`
- Title: DK-D9 · Dark · Budget review: question card, “Where should the rest go?”, Carry over + Decide later
- Route: dark version of D9
- Taps: “Split it” → D9s; “Carry over £373.83” → D9c; “Decide later” → DK-D1b; “See all” → B7e; “Use £180” → D8

### DK-D8s · reference
- Board: `docs/design/boards/DK-D8s.png`
- Title: DK-D8s · Dark · Next budget after moving money to savings: “To savings” row
- Route: dark version of D8s
- Taps: “24 Dec – 23 Jan” → D8d; “Add category” → D4; “Start on Thu 24 Dec” → D1c
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Decided 21 Dec. D8 after you moved money to savings last budget (PR #28): “To savings − £50.00” sits with the other inputs, and the total and split use it (£4,210.06). Tap the dates under “Next budget” (⌄) to change when it starts (D8d); Pocket already moves payday for weekends, bank holidays and December (I6).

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
- Taps: “Trips” → H1-2; “Yes, add it” → E6y; “No” → E6n; “Spent” → FX4s; “See all expenses” → B5; “Budget” → DK-D1; “Settings” → DK-I1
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


## X · Explorations (options we looked at; the decided versions live in their flow above)

### RP1 · do-not-build
- Board: `docs/design/boards/RP1.png`
- Title: RP1 · PARKED 21 Dec · Fund: top it back up (not for now; card and Add money overlap)
- Route: — parked, do not build
- Taps: 
- Design note: EXPLORATION · NOT PART OF THE SCREEN Replenish (idea from Monarch’s “spending reduces goal progress”). A fund set to “Top it back up” (RP2) shows this card after you spend from it, until the money is back. “Add £250 now” opens Add money with the amount filled in (from this month’s spending money). “£50 over 5 budgets” adds £50 to your planned savings for the next 5 budgets, into this fund, and the card shows progress (“£100 of £250 back”). No nagging elsewhere: it only shows here and on the fund’s row in the Saving tab as “£250 to top up”. Funds set to “Let it run down” and trip pots never show it.

### RP2 · do-not-build
- Board: `docs/design/boards/RP2.png`
- Title: RP2 · PARKED 21 Dec · Fund: when you spend from it (not for now)
- Route: — parked, do not build
- Taps: “Add fund” → F1
- Design note: EXPLORATION · NOT PART OF THE SCREEN The choice lives on Add fund and Edit fund, as option cards like Withdraw’s. Default: “Top it back up” for a fund with no date (emergency money), “Let it run down” for one with a target date. Trip pots don’t get the choice: a trip is always spent down (R24). Once set, it only changes whether RP1’s card appears.

### TS1 · reference
- Board: `docs/design/boards/TS1.png`
- Title: TS1 · ✓ DECIDED 21 Dec · Feedback: when Pocket uses a toast (rules + every place in the journey)
- Route: — toast rules reference, not a screen
- Taps: “C2” → C2; “C9” → C9; “CT2” → CT2; “B1s” → B1s; “H3-11s” → H3-11s; “B10” → B10; “D2” → D2; “D2o” → D2o; “D13o” → D13o; “D13” → D13; “F6” → F6; “D9c” → D9c; “E6y” → E6y; “E6n” → E6n; “H1-13” → H1-13; “I3” → I3; “D4” → D4; “D7” → D7; “F4” → F4; “I1” → I1; “I8” → I8; “I9” → I9; “D8” → D8; “D1c” → D1c
- Design note: EXPLORATION · NOT PART OF THE SCREEN Today there are two toast styles (B1s and C2 differ in icon, colours and padding) and they sit in different places. TS2 makes them one component; TS3 shows how it moves. New toasts this adds: delete expense, remove from budget, move money, data export. Settings, new budgets and new rows get no toast: the screen already shows the change.

### TS2 · reference
- Board: `docs/design/boards/TS2.png`
- Title: TS2 · ✓ DECIDED 21 Dec · Toast: one component, now on B1s, C2–C9, E6, H3-11s, D9c
- Route: — toast component reference
- Design note: EXPLORATION · NOT PART OF THE SCREEN Changes from today: one check icon (B1s’s filled circle), one link colour for Undo (#A9B4FF, 8.3:1 on ink), title weight 500 everywhere, and the time-left line. C2’s outline icon and bold title go.

### TS3 · reference
- Board: `docs/design/boards/TS3.png`
- Title: TS3 · ✓ DECIDED 21 Dec · Toast motion: spring in (320 ms), sink out (180 ms) · replay
- Route: — toast motion reference
- Taps: “Saving” → F1; “Debts” → G1; “£189.86 a day · 11 days left” → D1i; “£122.98 in bills by 23 Dec 5 payments” → E1; “Add category” → D4; “Housing £0.00 left £950 paid on 1 Dec” → D3; “Grocery £87.57 left of £400” → D3; “Eating out & Socialising £21.50 left of £160” → D3; “Transport £58.00 left of £120” → D3; “Shopping £65.70 left of £120” → D3; “Health and fitness £40.00 left of £40 · nothing spent yet” → D3; “Subscription £47.98 left £22.98 left to pay · Spotify, Netfl” → D3; “Expenses” → B1; “Settings” → I1
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Second way in: the Left to spend card ends with what is left to pay this budget; tapping it opens the same Recurring payments screen. Same numbers as the calendar.
- Design note: DESIGN NOTE · NOT PART OF THE SCREEN Extras in every option: the check draws itself in after the toast lands (300 ms); the line along the bottom shows how long Undo lasts and stops while you hold the toast; swipe down closes it; a new toast swaps the text instead of stacking. On the phone, a light haptic tap when it appears. Reduced motion: a 150 ms fade, nothing moves. Entrances stay under 400 ms (NN/g and most systems keep UI motion at 100–500 ms); the exit is quicker than the entrance so it never holds you up.
