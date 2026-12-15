# Pocket: how the flows work (15 Dec 2026)

This file covers what triggers what: the things that happen on a date or after an event, every flow from start to finish, where each button goes, and what you land on afterwards. The canvas has a short version on board **DS9 · Flows & triggers**. The rules behind each step are in `rules.md` (R-numbers), and every screen ID is a board in `inventory.md`.

Example data for the whole prototype:
- Today is **Sun 13 Dec 2026**, mid-budget (24 Nov – 23 Dec, 11 days left).
- The **Taiwan** trip is running (4 Dec – 15 Jan, day 10 of 43).
- **Japan** is coming up (4–18 Apr).

Part 3 at the end is the full tap map, generated from the boards.

---

## Part 1 · Triggers that aren't taps

Some screens appear because of a date or something that happened, so a tap can't reach them. The canvas's **Jump to a moment** board starts each of them.

| Trigger | What happens | Screen | Goes away when |
|---|---|---|---|
| **Payday**: the budget's start date (24 Dec) | Budget shows the new budget with a banner card: "Last budget ended · £373.83 left over", an amber **Action required** pill and **Review**. The daily amount restarts (£86.03 a day · 31 days left). | D1b | You choose in the review (D9 → D9c) or carry it over. Until then the pill stays. |
| Payday, then **Review** | The question card "Where should the rest go?" appears. | D9 | — |
| You finish the review and **Start** the new budget on D8 | The new budget appears with no banner. The leftover shows only in D8's plan. | D1c | — |
| A category goes **over its limit** | Budget shows the over state: a red "£X over" line and a tip with **Move money**. | D10 | The overspend is covered (D13) or the budget ends. |
| A recurring payment is **due** on a future day | The calendar shows it on that day, and it counts in "£122.98 in bills by 23 Dec". Tapping the day shows what's due (B3). | B1, B3, D1 | It is logged ("Add it now") or skipped ("Skip this month", which frees the money). |
| The app **spots a repeat**: the same payee and amount, about a month apart, 3 times (Netflix: 20 Sep, 20 Oct, 20 Nov) | A card on Expenses asks "Is Netflix a monthly payment?" | E6 | You answer: Yes → E6y toast, No → E6n toast, each with Undo. A "No" means it never asks again for that payee. |
| **No recurring payments** yet | Coming up stays on Expenses as an invitation (E3), and the Budget card invites you (E4). The daily amount can't hold back bills yet. | E3, E4 | The first one is added. |
| **First expense in another currency** (or foreign cash, or a voice entry with NT$) and no trip covers that date | A card asks "Make a trip?" It is shown once. | H3-4 | ✕ or **Not now**, and it never returns for that trip. **Add a trip** opens a blank H1-3. |
| A trip's **start date** arrives | Banners appear on Expenses (H3-1) and Budget (H3-2). The + menu adds to the trip (H3-3). Add forms show the Trip row (the CT row). New expenses on the trip's dates default to the trip (R26). | H3-1, H3-2, H3-3, CT1 | The day after the trip ends. |
| Day 1 of a trip, nothing spent yet | The trip's empty state appears. | H3-19 | The first expense. |
| A trip's money is **running low** | The trip shows the running-low state, with **Take out cash**. | H3-9 | *Open question: the threshold isn't set on the canvas.* |
| A trip's money is **used up** | The trip shows "used up" with **Add money** (opens C10, the Saving form). | H3-10 | Money is added. |
| A coming trip's **saving is behind** the pace it needs to reach its target by the start date | The trip shows the "behind" state, with **Set aside** (opens C10b with the trip picked). | H2-3 | Saving catches up. |
| A trip **ends** (the day after its end date) | It depends on the trip. **No budget**: H4-1, a summary with all-in costs. **Money left**: H4-2, a question card "Where should the rest go?" plus a cash card if foreign cash is left. **Over budget**: H4-4. The banners go. | H4-1, H4-2, H4-4 | The leftover is moved (H4-3), or the trip becomes past (H4-5). |
| Trip ended with **foreign cash left** | A card on H4-2 says "£30.35 cash still in your pocket · Decide". | H4-2 → H4-8 | You answer "What happened to it?" (H4-3c). |
| **Voice** understood nothing | Instead of the check screen, the "nothing understood" screen appears. | C17 | Try again (C11) or Add manually (C2). |
| A list is **empty** | Each list has its own empty state in the same frame: A4, B11, B12, B13, D11, D12, E3, E4, E5, F7, G6, H1-1, H2-4, H3-19, H4-9. | — | The first item. |

---

## Part 2 · Each flow, step by step

The arrows show **tap → screen**. "Lands on" is where you end up after the main action.

### A · Getting started (a new user)
1. Sign in with Google: A1 → A2.
2. Payday and income: the payday row opens the date picker PK1. Continue → A3.
3. Categories: the 7 defaults, with each one's need or want tag. "Add your own" → D4. Continue → A3b.
4. Savings fund, optional: Emergency savings, putting aside £400 each payday. "Start budgeting" or "Skip for now" → **A4**, the empty Expenses on day one of a fresh budget.

From A4, the + opens C1, "Add a recurring payment" opens E5, and the tabs go to Budget (D1) and Settings (I1).

*On purpose:* onboarding ends on 24 Dec, while the rest of the prototype is mid-budget on 13 Dec.

### Loading
Every tab screen and trip has a skeleton (SL1 Expenses, SL2 Budget, SL3 a trip) shown only if loading takes over 300 ms (R109–R111).

### B · Expenses (home tab)
- **B1** is the home: the calendar grid of amounts, "£122.98 in bills by 23 Dec", Coming up, and Recent.
- A past day with spending → **B2**, that day's list; tap the day again or "Show recent" to go back. A past day with nothing → **B13**.
- A day ahead → **B3**, what's due. "Add it now" logs it today; "Skip this month" frees the money. Both land on B1.
- The period label → **B6**, a sheet to pick a month or a budget.
- Analytics → **B7**: the B7a layout (ring, categories, then needs and wants). A slice focuses its category (B8). The period opens the picker (B9). With nothing spent → B11.
- See all → **B5**, every expense grouped by day; empty → B12.
- An expense row → **B10**, view and edit it. Save or Delete land on B1.
- Trips → **H1-2**. The + → C1, or CT1 on a trip's dates.

### C · Add at home (the + button)
**+ menu (C1):** Import from a file → C16 · Add by voice → C11 · Add manually → C2.

**Manually:** C2 → amount (C3), name (the smart category: C4 a name used before, C5 a known word, C6 no match), More categories (C7), Repeat (C8), Add another (C9). **Save → B1**, with the toast "Saved · £4.50 · Eating out" and Undo.
- The Saving tab → **C10**: set aside into a fund. New fund → F4.
- Turning on Repeat makes it a recurring payment as well.

**Voice:** C11, say it ("Yesterday …") → Read my expenses → C12, Claude reads it → C13, check the rows. A row → C14 (fix one: Done or Remove → C13). "Date for all" changes every row. **Save → B1s**: Expenses with the saved toast; Undo returns to C13.
- Nothing understood → C17.

**Import:** C16, match the columns (each opens the PK2 picker) → "Import 39 expenses" → B1.

### CT · Add on a trip (only between a trip's dates)
**+ menu on a trip (CT1):** the same items, opening the trip versions.

**Manually:** CT2 (and CT4–CT6 for the smart category). The Trip row is set to 🇹🇼 Taiwan; tap it for "Not in a trip". With Trip set, Paid with (Card/Cash) and Paid from "Taiwan trip" show. **Save → H3-11**, the trip's Expenses tab.

**Voice:** CT11 → CT12 (NT$ is read as cash) → CT13. Each row is tagged 🇹🇼 Trip or At home; NT$ rows are fixed. CT14 fixes one row. **Save → H3-11s**, with the toast "8 to your Taiwan trip · 1 to your budget". Undo returns to CT13.

**Before a trip:** Japan's Expenses tab is empty (H2-4) → Add expense → **CT2j**, with Trip set to Japan and Paid from = the Japan pot. Save → H3-11b. The Japan ⋯ menu's "Add an expense from before the trip" goes to CT2j too.

### D · Budget: Spending
- **D1** is the summary card: "£189.86 a day · 11 days left", the bar, and the bills row.
  - The **bar → D1t**, a tooltip "£1,529.25 spent of £3,886.23"; tap again to close.
  - The **"a day" line → D1i**, the sheet "how it's worked out"; Done closes it.
  - The **bills row → E1**.
- A category row → **D3**, its template screen. "See all 9 expenses" → D3e, expanded in place; "Show less" → D3. Add expense → C2. A category with nothing spent → D12.
- A category's ⋯ → **D2** → Edit → D7. Add category → D4 (D5: an icon picked from the name; D6: change the icon).
- Tabs: Saving → F1, Debts → G1.
- **Over budget:** D10 → Move money → **D13**, cover the overspend. "Move £84.20" → D1; "Leave it: take it off the next budget" → D10.
- **Payday** (see Part 1): D1b → Review → **D9**, the question card.
  - **Carry over £373.83 → D9c**: a green line plus a toast with Undo (Undo → D9).
  - **Split it → D9s** (the button becomes "Split £373.83") → **D9d**, split across funds → **D8**.
  - **Decide later → D1b**; the pill stays. Coming back later → D9r, a quiet row.
  - The tip "Use £180" → D8.
  - **D8** sets the new budget, with the read-only "Left over · From your last budget £373.83" row. "Start on Thu 24 Dec" → **D1c**, the new budget at £86.03 a day.

### E · Recurring payments
- The ways in: "See all" in Coming up (B1), the bills row (D1), Settings › Recurring payments (opens E2).
- **E1 Upcoming** (a row → E7, the template) and **E2 All** (grouped by how often; Paused at the bottom). The + → **E8**, add one → E1.
- **E7**: How often, Next payment, Category, Paid from and Pays off a debt each open a picker. "Pause this payment" or Delete → E2. Save → E1.
- **E5**, the first visit: a suggestion (Rent, Phone, Netflix …) → E8, filled in. "Add a recurring payment" → E8, blank.
- **E6**, the app asks: "Yes, add it" → E6y; "No" → E6n. Both have Undo → E6. Neither opens the expense.

### F · Budget: Saving
- **F1**: Funds and the Trips card. Taiwan "spending now" → H3-5; Japan "saving" → H2-2. All trips → H1-2. Move → **F6** (by percentage) or **F6b** (by amount) → "Move £400.00" → F1. Add fund → F4. A fund → **F3**, the template; its ⋯ → F2.
- No funds → F7.

### G · Budget: Debts
- **G1** → a debt → **G3** → Log a payment → G4 → Save → G3. Add debt → G5. A debt's ⋯ → G2. No debts → G6.
- A Clearpay recurring payment links to its debt.

### H1 · Make a trip
- Trips → **H1-2**, the list: Now, Coming up, Past, with "Add a trip" beside Now. No trips → H1-1.
- **H1-3**, the new trip: the flag comes from the name (H1-4 to change it, H1-5 search, H1-6 no match, H1-7 several countries). Dates → H1-8. "Add stops, for a trip to several places" → H3-15.
- **Just track it** (H1-9) → Create trip → H1-2.
- **With a budget** (H1-10): total, then known costs (Add a cost → H1-11; a cost → H1-12 → "Mark as booked" → H1-13). Create trip → **H2-2**. The trip's pot is created now.

### H2 · Before the trip
- H2-1 has no budget (Set a budget → H1-10).
- H2-2 is on track; H2-3 is behind.
- **Set aside → C10b**, with the trip picked → back to H2-2.
- The Expenses tab is empty (H2-4) → Add expense → CT2j.

### H3 · During the trip
- **H3-5** is the trip with its pot: "£1,617.60 left of £1,930, £47.58 a day for 34 days", card money and cash, and the Plan card.
  - Expenses → H3-11 (an expense → H3-13, edit; Save or Delete → H3-11).
  - Take out cash → **H3-14** (sets the withdrawal rate used for cash) → H3-5.
  - Add a cost → H4-10.
  - ⋯ → H4-6.
- Add while away (H3-12): Save or Add another → H3-5.
- Japan, with a budget: H3-6 → Add a cost → H3-7 → H3-8 (plans changed: a new daily figure, with Undo).
- Several stops: H3-15 → Create trip → **H3-16** → a stop → H3-18; Add a stop → H3-17.
- A trip with no budget: H3-5n (the pattern) → Set a budget → H4-10.
- The chart rules for any length are in H5-1 to H5-6 (a week bar → H5-2 → "See this week's expenses" → H3-11).

### H4 · After the trip, and managing it
- **H4-2**, money left: "Move £158.20" → **H4-3** (moved: the green line plus the toast). "Decide later" → H1-2. Coming back later → **H4-5b**, a quiet row.
- The cash card → **H4-8**, "What happened to it?" (I still have it / I changed it back / I spent it) → **Confirm** → H4-3c. "Decide later" → H4-2.
- H4-1 ended with no budget. H4-4 ended over budget. H4-5 is a past trip. H4-9 is the empty past-trips list.
- **⋯ menu** (H4-6, or H4-6b for Japan):
  - "Edit name and dates" or "Change the budget" → H4-10 / H4-10b (Save changes → the trip).
  - "Add an expense from before the trip" → CT2 / CT2j.
  - "Delete trip" → H4-7 → Delete → H1-2, or "Keep it" → H3-5.

### I · Settings
- **I1** → Budget dates (I6) · Language and currency (I2; Home currency opens PK2) · **Appearance** (I8: System / Light / Dark) · Recurring payments (E2) · Trips (H1-2) · Account (I3) · Privacy (I4) · Help (I5) · Sign out (A1).
- I3–I5's inner links are out of scope.

### Shared sheets
- **PK1, the date picker.** Every Date, Next payday and Next payment row opens it. Today and Yesterday are quick picks. Done returns to where you came from.
- **PK2, the list picker.** Every pick-one row opens it: Paid from, Paid with, Trip, How often, Category, Pays off a debt, Home currency, Appearance, and the import columns.

---

## Part 3 · Full tap map (generated from the boards)

For every screen, **Taps** lists each tappable thing and where it goes; **Opened from** lists every screen with a tap that leads here. Tab-bar and Back links are included. The Dark (DK-) and design-system boards are left out. “Icon button” is a Back, ✕, ⋯ or + icon.

### A · Getting started

**A1** · ★ NEW SCREEN · Sign in  
Taps: Continue with Google → A2  
Opened from: A2, I1

**A2** · ★ NEW SCREEN · Set up: payday and income  
Taps: Icon button → A1 · Next payday Thu 24 Dec → PK1 · Continue → A3  
Opened from: A1, A3

**A3** · ★ NEW SCREEN · Set up: categories  
Taps: Icon button → A2 · Add your own → D4 · Continue → A3b  
Opened from: A2, A3b

**A3b** · ★ NEW SCREEN · Set up: savings fund (optional)  
Taps: Icon button → A3 · Start budgeting / Skip for now → A4  
Opened from: A3

**A4** · EMPTY STATE · First day of a new budget: empty Expenses  
Taps: Trips → H1-2 · Add expense / + → C1 · Add a recurring payment → E5 · Budget → D1 · Settings → I1  
Opened from: A3b


### B · Expenses

**B1** · Expenses home: labelled Trips button, amount grid, Coming up  
Taps: Trips → H1-2 · Analytics → B7 · 24 Nov – 23 Dec → B6 · a calendar day → B2 · a calendar day → B13 · a calendar day → B3 · See all → B5 · Pret A Manger Eating out & Soc (+5 more rows) → B10 · See all → E1 · Spotify Due Tue 15 Dec £11.99 (+4 more rows) → E7 · Budget → D1 · Settings → I1 · + → C1  
Opened from: B10, B11, B12, B13, B2, B3, B5, B7, B7a, B7b, B8, B9, C1, C10, C11, C16, C2, C3, C4, C5, C6, C7, C8, C9, CT1, CT11, D1, D10, D11, D1b, D1c, D1i, D1t, D2, E1, E4, F1, F2, F7, G1, G2, G6, H1-1, H1-2, H3-2, H3-4, H4-9, I1

**B2** · Tap a past day: that day's expenses  
Taps: Trips → H1-2 · Show recent → B1 · Add expense on Sun 6 Dec → C2 · Budget → D1 · Settings → I1 · + → C1  
Opened from: B1, B1s

**B3** · Tap a day ahead: what is due  
Taps: Trips → H1-2 · Add it now / Skip this month → B1 · Budget → D1 · Settings → I1 · + → C1  
Opened from: B1, B1s

**B4** · Edge cases on the grid  
Taps: Trips → H1-2 · Budget → D1 · Settings → I1 · + → C1  
Opened from: — (a state of B1 (grid edge cases))

**B5** · See all: every expense, grouped by day  
Taps: Icon button → B1 · Card / Add manually → C2 · Budget → D1 · Settings → I1 · Add by voice → C11  
Opened from: B1, B1s, E3, E6, E6n, E6y

**B6** · Tap the period: month or budget  
Taps: Trips → H1-2 · Budget → D1 · Settings → I1 · + → C1  
Opened from: B1, B11, B12, B1s

**B7** · Analytics tab (built from the chosen B7a)  
Taps: Trips → H1-2 · Icon button → B1 · Budget → D1 · Settings → I1  
Opened from: B1, B1s, D9, D9c, D9r, D9s

**B8** · Tap a slice: it focuses (B7a layout)  
Taps: Trips → H1-2 · Icon button → B1 · Budget → D1 · Settings → I1  
Opened from: — (a state of B7: tap a slice)

**B9** · Analytics: tap the period (B7a layout)  
Taps: Trips → H1-2 · Icon button → B1 · Budget → D1 · Settings → I1  
Opened from: — (a state of B7: tap the period)

**B10** · ★ NEW SCREEN · Tap an expense: view and edit it  
Taps: Icon button (+2 more rows) → B1 · Date Thu 10 Dec → PK1 · Paid from Spending money → PK2  
Opened from: B1, B1s, H3-11b

**B11** · ★ NEW SCREEN · EMPTY STATE · Analytics: nothing spent yet  
Taps: Trips → H1-2 · Calendar → B1 · 24 Nov – 23 Dec → B6 · Add expense → C2 · Budget → D1 · Settings → I1 · + → C1  
Opened from: — (empty state of B7)

**B12** · ★ NEW SCREEN · EMPTY STATE · See all: no expenses yet  
Taps: Icon button → B1 · December 2026 → B6 · Add expense → C2  
Opened from: — (empty state of B5)

**B13** · ★ NEW SCREEN · EMPTY STATE · A past day with nothing spent  
Taps: Trips → H1-2 · Show recent → B1 · Add expense on Thu 3 Dec → C2 · Budget → D1 · Settings → I1 · + → C1  
Opened from: B1, B1s

**B7a** · ✓ CHOSEN · Analytics tab: needs and wants as its own section  
Taps: Trips → H1-2 · Icon button → B1 · Budget → D1 · Settings → I1  
Opened from: — (B7 is built from this)

**B7b** · NOT CHOSEN · kept to compare: Analytics without needs and wants  
Taps: Trips → H1-2 · Icon button → B1 · Budget → D1 · Settings → I1 · Add manually → C2 · Add by voice → C11  
Opened from: — (not chosen, do not build)


### C · Add

**C1** · + menu: Add manually, Add by voice  
Taps: Trips → H1-2 · Budget → D1 · Settings → I1 · Import from a file → C16 · Add manually → C2 · Add by voice → C11 · Icon button → B1  
Opened from: A4, B1, B11, B13, B1s, B2, B3, B4, B6, C16, D1, D10, D11, D1b, D1c, D1i, D1t, D2, E3, E4, E6, E6n, E6y, F1, F2, F7, G1, G2, G6, I1

**C2** · Add manually: expense  
Taps: Icon button → B1 · Date Today, 13 Dec → PK1 · Icon button → PK2  
Opened from: B11, B12, B13, B2, B5, B7b, C1, C17, D12, D3, D3e

**C3** · Tap the amount: phone number pad  
Taps: Icon button → B1 · Date Today, 13 Dec → PK1 · Icon button → PK2  
Opened from: — (a state of C2: tap the amount)

**C4** · A name used before: its category picked  
Taps: Icon button / Save → B1 · Saving → C10 · Date Today, 13 Dec → PK1 · Paid from → PK2  
Opened from: — (a state of C2: type a name used before)

**C5** · A known word: matched to a category  
Taps: Icon button / Save → B1 · Saving → C10 · Date Today, 13 Dec → PK1 · Paid from → PK2  
Opened from: — (a state of C2: type a known word)

**C6** · No match: most-used first  
Taps: Icon button / Save → B1 · Saving → C10 · Date Today, 13 Dec → PK1 · Paid from → PK2  
Opened from: — (a state of C2: no match)

**C7** · More categories  
Taps: Icon button → B1 · Date Today, 13 Dec → PK1 · Icon button → PK2  
Opened from: — (a state of C2: tap More)

**C8** · Repeat  
Taps: Icon button → B1 · Date Today, 13 Dec → PK1 · Icon button → PK2  
Opened from: — (a state of C2: tap Repeat)

**C9** · After Add another  
Taps: Icon button → B1 · Date Today, 13 Dec → PK1 · Icon button → PK2  
Opened from: — (a state of C2: after Add another)

**C10** · Saving tab: into a fund  
Taps: Icon button → B1 · New fund → F4 · Date Today, 13 Dec → PK1  
Opened from: C4, C5, C6, CT4, CT5, CT6, G4, H3-10

**C11** · Add by voice: talk (at home, pounds)  
Taps: Icon button → B1 · Read my expenses → C12  
Opened from: B5, B7b, C1, C12, C13, C17

**C12** · Claude reads it (at home)  
Taps: Icon button → C11 · Sorting your expenses… ✓ Found 6 things  → C13  
Opened from: C11

**C13** · Check the entries (at home)  
Taps: Icon button → C11 · Tap any row to change its name, amount,  → C14 · Icon button → B1s  
Opened from: B1s, C12, C14

**C14** · Fix one row (at home)  
Taps: Icon button (+2 more rows) → C13  
Opened from: C13

**B1s** · ★ NEW SCREEN · Saved by voice at home: back on Expenses (B1) with the saved toast (replaces C15) · ♻ copy of B1  
Taps: Trips → H1-2 · Analytics → B7 · 24 Nov – 23 Dec → B6 · a calendar day → B2 · a calendar day → B13 · a calendar day → B3 · See all → B5 · Pret A Manger Eating out & Soc (+11 more rows) → B10 · See all → E1 · Spotify Due Tue 15 Dec £11.99 (+4 more rows) → E7 · Budget → D1 · Settings → I1 · + → C1 · Undo → C13  
Opened from: C13

**C16** · ★ NEW SCREEN · Import from a file  
Taps: + → C1 · Date Date (+2 more rows) → PK2 · Import 39 expenses → B1  
Opened from: C1, CT1

**C17** · ★ NEW SCREEN · EMPTY STATE · Voice: nothing understood  
Taps: Icon button / Try again → C11 · Add manually → C2  
Opened from: — (outcome of C12 when nothing is understood)


### CT · Add on a trip

**CT1** · + menu on a trip (same as C1; opens the trip versions)  
Taps: Trips → H1-2 · Budget → D1 · Settings → I1 · Import from a file → C16 · Add manually → CT2 · Add by voice → CT11 · Icon button → B1  
Opened from: H3-1, H3-2, H3-3, H3-4

**CT2** · Add manually on a trip: Trip row and Paid with show  
Taps: Icon button → H3-11 · Date Today, 13 Dec → PK1 · Icon button → PK2  
Opened from: CT1, H3-19, H4-6

**CT4** · A name used before, on a trip  
Taps: Icon button / Save → H3-11 · Saving → C10 · Date Today, 13 Dec → PK1 · Paid from → PK2  
Opened from: — (a state of CT2)

**CT5** · A known word, on a trip  
Taps: Icon button / Save → H3-11 · Saving → C10 · Date Today, 13 Dec → PK1 · Paid from → PK2  
Opened from: — (a state of CT2)

**CT6** · No match, on a trip  
Taps: Icon button / Save → H3-11 · Saving → C10 · Date Today, 13 Dec → PK1 · Paid from → PK2  
Opened from: — (a state of CT2)

**CT11** · Add by voice on a trip: NT$ and cash  
Taps: Icon button → B1 · Read my expenses → CT12  
Opened from: CT1, CT12, CT13

**CT12** · Claude reads it: NT$ is cash  
Taps: Icon button → CT11 · Sorting your expenses… ✓ Found 9 things  → CT13  
Opened from: CT11

**CT13** · Check the entries: each row tagged 🇹🇼 Trip or At home; NT$ always goes to the trip  
Taps: Icon button → CT11 · Tap a row to fix it. Tap 🇹🇼 Trip or At h → CT14 · Icon button → H3-11s  
Opened from: CT12, CT14, H3-11s

**CT14** · Fix one row: cash you paid on the left  
Taps: Icon button (+2 more rows) → CT13  
Opened from: CT13

**H3-11s** · ★ NEW SCREEN · Saved by voice on a trip: the trip’s Expenses tab with the saved toast (replaces CT15) · ♻ copy  
Taps: Icon button → H1-2 · Icon button → H4-10 · Summary → H3-5 · Icon button → H3-13 · Undo → CT13  
Opened from: CT13

**CT2j** · ★ NEW SCREEN · Japan before the trip: add a cost paid from the Japan pot (from H2-4) · ♻ copy of CT2  
Taps: Icon button → H3-11b · Date Today, 13 Dec → PK1 · Icon button → PK2  
Opened from: H2-4, H4-6b


### D · Budget: Spending

**D1** · Budget mid-month: “£189.86 a day · 11 days left” (tap → D1i), “in bills” row; tap the bar → D1t  
Taps: Saving → F1 · Debts → G1 · Icon button → D1t · £189.86 a day · 11 days left → D1i · £122.98 in bills by 23 Dec 5 payments → E1 · Add category → D4 · Housing £0.00 left £950 paid o (+6 more rows) → D3 · Icon button → D2 · Expenses → B1 · Settings → I1 · + → C1  
Opened from: A4, B1, B11, B13, B1s, B2, B3, B4, B5, B6, B7, B7a, B7b, B8, B9, C1, CT1, D12, D13, D1i, D1t, D3, D3e, D4, D5, D6, D7, E3, E6, E6n, E6y, F1, F2, F7, G1, G2, G6, H3-1, H3-3, H3-4, I1

**D1t** · ★ NEW SCREEN · Budget: bar tapped shows a tooltip “£1,529.25 spent of £3,886.23” (from LX11b)  
Taps: Saving → F1 · Debts → G1 · £1,529.25 spent of £3,886.23 → D1 · £189.86 a day · 11 days left → D1i · £122.98 in bills by 23 Dec 5 payments → E1 · Add category → D4 · Housing £0.00 left £950 paid o (+6 more rows) → D3 · Icon button → D2 · Expenses → B1 · Settings → I1 · + → C1  
Opened from: D1, D1i

**D1i** · ★ NEW SCREEN · Tap “£189.86 a day”: how it’s worked out (essentials and bills held back) · TEMPLATE  
Taps: Saving → F1 · Debts → G1 · Icon button → D1t · £189.86 a day · 11 days left → D1i · £122.98 in bills by 23 Dec 5 payments → E1 · Add category → D4 · Housing £0.00 left £950 paid o (+6 more rows) → D3 · Icon button → D2 · Expenses → B1 · Settings → I1 · + → C1 · Done → D1  
Opened from: D1, D1b, D1c, D1t

**D2** · Tap ⋯ on a category  
Taps: £122.98 in bills by 23 Dec 5 payments → E1 · Add category → D4 · Edit → D7 · Expenses → B1 · Settings → I1 · + → C1  
Opened from: D1, D1b, D1c, D1i, D1t

**D3** · ★ NEW SCREEN · Tap a category: its own screen · TEMPLATE: same layout for every row  
Taps: Icon button → D1 · Add expense → C2 · See all 9 expenses → D3e  
Opened from: D1, D10, D1b, D1c, D1i, D1t, D3e

**D3e** · ★ NEW SCREEN · Category with all 9 expenses shown (D3’s “See all 9 expenses” expands the card); Show less  
Taps: Icon button → D1 · Add expense → C2 · Show less → D3  
Opened from: D3

**D4** · Add category  
Taps: Icon button → D1  
Opened from: A3, D1, D10, D11, D1b, D1c, D1i, D1t, D2, D8, E4

**D5** · Type a name: icon picked for you  
Taps: Icon button → D1  
Opened from: — (a state of D4: type a name)

**D6** · Tap the icon to change it  
Taps: Icon button → D1  
Opened from: — (a state of D4: tap the icon)

**D7** · Edit a category  
Taps: Icon button → D1  
Opened from: D2

**D8** · Set new budget: “Left over · From your last budget £373.83” under Savings; spending money £4,260.06  
Taps: Icon button → D9 · Add category → D4 · Start on Thu 24 Dec → D1c  
Opened from: D9, D9c, D9d, D9r, D9s

**D9** · Budget review: question card, “Where should the rest go?”, Carry over + Decide later  
Taps: Icon button / Decide later → D1b · Split it → D9s · Carry over £373.83 → D9c · See all → B7 · Use £180 → D8  
Opened from: D1b, D8, D9c, D9s

**D9c** · ★ NEW SCREEN · Review just done: green line + toast with Undo  
Taps: Icon button → D1b · See all → B7 · Use £180 → D8 · Undo → D9  
Opened from: D9

**D9r** · ★ NEW SCREEN · Review, coming back later: H4-5 row “£373.83 left over · Carried into next budget” (from LX3)  
Taps: Icon button → D1b · See all → B7 · Use £180 → D8  
Opened from: — (D9 when you come back after choosing)

**D10** · ★ NEW SCREEN · Over budget  
Taps: Saving → F1 · Debts → G1 · Move money → D13 · Add category → D4 · Eating out & Socialising £220. (+3 more rows) → D3 · Expenses → B1 · Settings → I1 · + → C1  
Opened from: D13

**D11** · ★ NEW SCREEN · EMPTY STATE · Spending: no categories yet  
Taps: Saving → F1 · Debts → G1 · Add category → D4 · Expenses → B1 · Settings → I1 · + → C1  
Opened from: — (empty state of D1)

**D12** · ★ NEW SCREEN · EMPTY STATE · A category with nothing spent  
Taps: Icon button → D1 · Add expense → C2  
Opened from: — (empty state of D3)

**D1b** · Payday: “Action required” pill on “Last budget ended”, Review opens D9; “£86.03 a day”  
Taps: Saving → F1 · Debts → G1 · Action required Last budget ended £373.8 → D9 · £86.03 a day · 31 days left → D1i · £1,072.98 in bills by 23 Jan 6 payments → E1 · Add category → D4 · Housing £950.00 left of £950 · (+6 more rows) → D3 · Icon button → D2 · Expenses → B1 · Settings → I1 · + → C1  
Opened from: D9, D9c, D9r, D9s

**D13** · ★ NEW SCREEN · Over budget: cover the overspend (from D10 Move money)  
Taps: Icon button / Leave it: take it off the next budget → D10 · Move £84.20 → D1  
Opened from: D10

**D9s** · D9 with Split it picked: button becomes “Split £373.83”, opens D9d  
Taps: Icon button / Decide later → D1b · Next budget Default → D9 · Split £373.83 → D9d · See all → B7 · Use £180 → D8  
Opened from: D9, D9d

**D9d** · ★ NEW SCREEN · Split what’s left (from D9s “Split £373.83”) · ♻ built from F6b  
Taps: Icon button → D9s · Split £373.83 → D8  
Opened from: D9s

**D1c** · New budget, day 1 (from D8 Start): “£86.03 a day · 31 days left”, no left-over line  
Taps: Saving → F1 · Debts → G1 · £86.03 a day · 31 days left → D1i · £1,072.98 in bills by 23 Jan 6 payments → E1 · Add category → D4 · Housing £950.00 left of £950 · (+6 more rows) → D3 · Icon button → D2 · Expenses → B1 · Settings → I1 · + → C1  
Opened from: D8

**D9b-tip** · EXPLORATION · Tip button colour on amber (not chosen: tips keep the periwinkle text link)  
Taps: —  
Opened from: — (exploration, do not build)


### E · Recurring payments

**E1** · Recurring payments: Upcoming  
Taps: Icon button → B1 · Icon button → E8 · All → E2 · Spotify Due Tue 15 Dec · every (+7 more rows) → E7  
Opened from: B1, B1s, D1, D1b, D1c, D1i, D1t, D2, E2, E7, E8

**E2** · Recurring payments: All  
Taps: Icon button / Upcoming → E1 · Icon button → E8 · Rent 1st · Needs £950.00 (+7 more rows) → E7  
Opened from: E1, E7, I1

**E3** · EMPTY STATE · Nothing set up: Coming up invites you  
Taps: Trips → H1-2 · Add a recurring payment → E5 · See all expenses → B5 · Budget → D1 · Settings → I1 · + → C1  
Opened from: E5

**E4** · EMPTY STATE · Nothing set up: Budget invites you  
Taps: Add your bills and subscriptions → E5 · Add category → D4 · Expenses → B1 · Settings → I1 · + → C1  
Opened from: — (empty state of D1 (no recurring payments))

**E5** · EMPTY STATE · First visit  
Taps: Icon button → E3 · Rent (+6 more rows) → E8  
Opened from: A4, E3, E4

**E6** · Two more ways in  
Taps: Trips → H1-2 · Yes, add it → E6y · No → E6n · See all expenses → B5 · Budget → D1 · Settings → I1 · + → C1  
Opened from: E6n, E6y

**E6y** · ★ NEW SCREEN · “Make it recurring” tapped: card goes, toast “Netflix is now a recurring payment” + Undo  
Taps: Trips → H1-2 · See all expenses → B5 · Budget → D1 · Settings → I1 · + → C1 · Undo → E6  
Opened from: E6

**E6n** · ★ NEW SCREEN · “Not recurring” tapped: card goes, toast “Okay, we won’t ask about Netflix again” + Undo  
Taps: Trips → H1-2 · See all expenses → B5 · Budget → D1 · Settings → I1 · + → C1 · Undo → E6  
Opened from: E6

**E7** · ★ NEW SCREEN · Tap a payment: view and edit it · TEMPLATE: same layout for every row  
Taps: Icon button (+2 more rows) → E2 · How often Monthly (+3 more rows) → PK2 · Next payment Sun 20 Dec → PK1 · Save → E1  
Opened from: B1, B1s, E1, E2

**E8** · ★ NEW SCREEN · Add a recurring payment  
Taps: Icon button / Add payment → E1  
Opened from: E1, E2, E5


### F · Budget: Saving

**F1** · Saving tab: your funds  
Taps: Spending → D1 · Debts → G1 · Move → F6 · Add fund → F4 · All trips → H1-2 · 🇹🇼 Taiwan £1,617.60 left Spending now ·  → H3-5 · 🇯🇵 Japan £800.00 Saving · £800 of £2,000 → H2-2 · Expenses → B1 · Settings → I1 · + → C1  
Opened from: D1, D10, D11, D1b, D1c, D1i, D1t, F3, F4, F6, F6b, G1, G2, G6

**F2** · Tap ⋯ on a fund  
Taps: Spending → D1 · Debts → G1 · Move → F6 · Add fund → F4 · All trips → H1-2 · 🇹🇼 Taiwan £1,617.60 left Spending now ·  → H3-5 · 🇯🇵 Japan £800.00 Saving · £800 of £2,000 → H2-2 · Expenses → B1 · Settings → I1 · + → C1  
Opened from: F3

**F3** · Tap a fund: its own screen · TEMPLATE: same layout for every row  
Taps: Icon button → F1 · Icon button → F2  
Opened from: — (a fund row on F1 (template))

**F4** · Add fund  
Taps: Icon button / Add fund → F1  
Opened from: C10, C10b, F1, F2, F7

**F6** · ★ NEW SCREEN · Move money into funds  
Taps: Icon button / Move £400.00 → F1  
Opened from: F1, F2

**F7** · ★ NEW SCREEN · EMPTY STATE · No funds yet  
Taps: Spending → D1 · Debts → G1 · Add fund → F4 · Expenses → B1 · Settings → I1 · + → C1  
Opened from: — (empty state of F1)

**F6b** · ★ NEW SCREEN · Move money into funds: Amount selected  
Taps: Icon button / Move £400.00 → F1  
Opened from: — (a state of F6: Amount picked)


### G · Budget: Debts

**G1** · Debts tab: what you owe  
Taps: Spending → D1 · Saving → F1 · Add debt → G5 · Icon button → G3 · Expenses → B1 · Settings → I1 · + → C1  
Opened from: D1, D10, D11, D1b, D1c, D1i, D1t, F1, F2, F7, G3, G5

**G2** · Tap ⋯ on a debt  
Taps: Spending → D1 · Saving → F1 · Add debt → G5 · Icon button → G3 · Expenses → B1 · Settings → I1 · + → C1  
Opened from: G3

**G3** · Tap a debt: its own screen  
Taps: Icon button → G1 · Icon button → G2 · Log a payment → G4  
Opened from: G1, G2, G4, G6

**G4** · Log a payment  
Taps: Icon button / Save → G3 · Saving → C10  
Opened from: G3

**G5** · Add debt  
Taps: Icon button / Add debt → G1  
Opened from: G1, G2, G6

**G6** · EMPTY STATE · No debts yet  
Taps: Spending → D1 · Saving → F1 · Add debt → G5 · Icon button → G3 · Expenses → B1 · Settings → I1 · + → C1  
Opened from: — (empty state of G1)


### H1 · Trips: find Trips and make a trip

**H1-1** · EMPTY STATE · Trips: none yet  
Taps: Icon button → B1 · Add a trip → H1-3  
Opened from: — (empty state of H1-2)

**H1-2** · Trips list: now, coming up, past  
Taps: Icon button → B1 · Add a trip → H1-3 · 🇹🇼 Taiwan Day 10 of 43 · £312.40 spent £ → H3-5 · 🇯🇵 Japan 4–18 Apr · saved £800 of £2,000 → H2-2 · 🇵🇹 Lisbon 20–23 May · no budget In 158 d → H2-1 · 🇫🇷 Paris Aug 2026 · 5 days · £97 a day £ / 🇪🇸 Barcelona May 2026 · 4 days · £88 a d → H4-5  
Opened from: A4, B1, B11, B13, B1s, B2, B3, B4, B6, B7, B7a, B7b, B8, B9, C1, CT1, E3, E6, E6n, E6y, F1, F2, H1-10, H1-11, H1-12, H1-13, H1-3, H1-4, H1-5, H1-6, H1-7, H1-8, H1-9, H2-1, H2-2, H2-3, H2-4, H3-1, H3-10, H3-11, H3-11b, H3-11s, H3-15, H3-16, H3-17, H3-19, H3-3, H3-4, H3-5, H3-5n, H3-6, H3-7, H3-8, H3-9, H4-1, H4-2, H4-3, H4-3c, H4-4, H4-5, H4-5b, H4-6, H4-6b, H4-7, H5-1, H5-2, H5-3, H5-4, H5-5, H5-6, I1

**H1-3** · New trip: empty  
Taps: Icon button → H1-2 · Icon button → H1-4 · Dates Choose → H1-8 · Add stops, for a trip to several places → H3-15 · Set a budget Optional. Plan it and save  → H1-9  
Opened from: H1-1, H1-2, H1-4, H1-5, H3-4, H4-9

**H1-4** · Flag: tap to change  
Taps: Icon button → H1-2 · Dates Choose → H1-8 · Set a budget Optional. Plan it and save  → H1-9 · Done → H1-3  
Opened from: H1-3

**H1-5** · Flag: searching  
Taps: Icon button → H1-2 · Dates Choose → H1-8 · Set a budget Optional. Plan it and save  → H1-9 · Done → H1-3  
Opened from: — (a state of H1-4: typing in search)

**H1-6** · Flag: no match in the name  
Taps: Icon button → H1-2 · Dates Choose → H1-8 · Set a budget Optional. Plan it and save  → H1-9  
Opened from: — (a state of H1-3: name is not a place)

**H1-7** · Flag: several countries  
Taps: Icon button → H1-2 · Dates Choose → H1-8 · Set a budget Optional. Plan it and save  → H1-9  
Opened from: — (a state of H1-3: name has several countries)

**H1-8** · Choose dates  
Taps: Icon button → H1-2 · Dates Choose → H1-8 · Set a budget Optional. Plan it and save  / Done → H1-9  
Opened from: H1-3, H1-4, H1-5, H1-6, H1-7, H1-9

**H1-9** · Just track it (no budget)  
Taps: Icon button / Create trip → H1-2 · Dates 4–18 Apr 2027 → H1-8 · Set a budget Optional. Plan it and save  → H1-10  
Opened from: H1-3, H1-4, H1-5, H1-6, H1-7, H1-8

**H1-10** · With a budget: total, then known costs  
Taps: Icon button → H1-2 · Flights Dearest option £600 Estimate → H1-12 · Add a cost → H1-11 · Create trip → H2-2  
Opened from: H1-11, H1-12, H1-9, H2-1

**H1-11** · Add a cost  
Taps: Icon button → H1-2 · Flights Dearest option £600 Estimate → H1-12 · Add a cost → H1-11 · Done / Add cost → H1-10  
Opened from: H1-10, H1-12, H1-13, H2-1, H2-2, H3-6, H4-10, H4-10b

**H1-12** · Booked: the real price  
Taps: Icon button → H1-2 · Flights Dearest option £600 Estimate → H1-12 · Add a cost → H1-11 · Done → H1-10 · Mark as booked → H1-13  
Opened from: H1-10, H1-11, H1-13, H4-10, H4-10b

**H1-13** · Booked for less  
Taps: Icon button → H1-2 · Flights £100 under your estimate £500 Bo / Undo → H1-12 · Add a cost → H1-11 · Create trip → H2-2  
Opened from: H1-12


### H2 · Trips: before the trip

**H2-1** · Coming up, no budget  
Taps: Icon button → H1-2 · Icon button → H4-6 · Summary → H2-1 · Add a cost → H1-11 · Set a budget → H1-10  
Opened from: H1-2

**H2-2** · Coming up, saving on track  
Taps: Icon button → H1-2 · Icon button → H4-6b · Summary → H2-2 · Expenses → H2-4 · Set aside → C10b · Add a cost → H1-11  
Opened from: C10b, F1, F2, H1-10, H1-13, H1-2, H2-4, H4-9

**H2-3** · Coming up, saving behind  
Taps: Icon button → H1-2 · Icon button → H4-6b · Summary → H2-3 · Expenses → H2-4 · Set aside → C10b  
Opened from: — (date/pace trigger: saving behind (Part 1))

**H2-4** · EMPTY STATE · Expenses tab: nothing yet  
Taps: Icon button → H1-2 · Icon button → H4-6b · Summary → H2-2 · Expenses → H2-4 · Add expense → CT2j  
Opened from: H2-2, H2-3

**C10b** · ★ NEW SCREEN · Set aside from a trip: the trip is picked  
Taps: Icon button → H2-2 · New fund → F4 · Date Today, 13 Dec → PK1  
Opened from: H2-2, H2-3


### H3 · Trips: during the trip

**H3-1** · Banner on Expenses  
Taps: Trips → H1-2 · 🇹🇼 Taiwan · day 10 of 43 £1,617.60 left  → H3-5 · Budget → D1 · Settings → I1 · + → CT1  
Opened from: — (trip start date: banner on B1)

**H3-2** · Banner on Budget  
Taps: 🇹🇼 Taiwan · day 10 of 43 £1,617.60 left  → H3-5 · Expenses → B1 · Settings → I1 · + → CT1  
Opened from: — (trip start date: banner on D1)

**H3-3** · + menu during a trip  
Taps: Trips → H1-2 · 🇹🇼 Taiwan · day 10 of 43 £1,617.60 left  → H3-5 · Budget → D1 · Settings → I1 · + → CT1  
Opened from: — (trip start date: the + menu)

**H3-4** · First expense abroad: make a trip?  
Taps: Trips → H1-2 · Not now → B1 · Add a trip → H1-3 · Budget → D1 · Settings → I1 · + → CT1  
Opened from: — (event: first expense abroad)

**H3-5** · Taiwan with its pot: spending money left  
Taps: Icon button → H1-2 · Icon button → H4-6 · Summary → H3-5 · Expenses → H3-11 · Add a cost → H4-10 · Take out cash → H3-14  
Opened from: F1, F2, H1-2, H3-1, H3-11, H3-11s, H3-12, H3-14, H3-2, H3-3, H4-10, H4-6, H4-7, H4-9

**H3-6** · With a budget: spending money left  
Taps: Icon button → H1-2 · Icon button → H4-6b · Summary → H3-6 · Expenses → H3-11b · Add a cost → H3-7 · Add a cost → H1-11  
Opened from: H3-11b, H3-7, H3-8, H4-10b, H4-6b

**H3-7** · Add a cost while away  
Taps: Icon button → H1-2 · Icon button → H4-6b · Summary → H3-7 · Expenses → H3-11b · Done → H3-6 · Add cost → H3-8  
Opened from: H3-19, H3-6, H3-8

**H3-8** · Plans changed: new daily figure  
Taps: Icon button → H1-2 · Icon button → H4-6b · Summary → H3-8 · Expenses → H3-11b · Undo → H3-6 · Add a cost → H3-7  
Opened from: H3-7

**H3-9** · Running low  
Taps: Icon button → H1-2 · Icon button → H4-6 · Summary → H3-9 · Expenses → H3-11 · Take out cash → H3-14  
Opened from: — (event: trip money running low)

**H3-10** · Trip money used up  
Taps: Icon button → H1-2 · Icon button → H4-6 · Summary → H3-10 · Expenses → H3-11 · Add money → C10  
Opened from: — (event: trip money used up)

**H3-11** · Expenses tab: where it went  
Taps: Icon button → H1-2 · Icon button → H4-10 · Summary → H3-5 · Icon button → H3-13  
Opened from: CT2, CT4, CT5, CT6, H3-10, H3-13, H3-19, H3-5, H3-5n, H3-9, H4-1, H4-2, H4-3, H4-3c, H4-4, H4-5b, H5-2

**H3-12** · Add an expense while away  
Taps: Icon button (+2 more rows) → H3-5 · Date Today, 13 Dec → PK1 · Trip 🇹🇼 Taiwan (from the date) (+2 more rows) → PK2  
Opened from: — (older trip add form; CT2 is the main one)

**H3-13** · Edit an expense on a trip  
Taps: Icon button (+2 more rows) → H3-11 · Date Sat 12 Dec → PK1 · Trip 🇹🇼 Taiwan (from the date) (+2 more rows) → PK2  
Opened from: H3-11, H3-11s

**H3-14** · Take out cash  
Taps: Icon button / Take out cash → H3-5 · Date Today, 13 Dec → PK1  
Opened from: H3-19, H3-5, H3-9

**H3-15** · New trip: add stops as you go  
Taps: Icon button → H1-2 · Add a stop → H3-17 · Create trip → H3-16  
Opened from: H1-3

**H3-16** · One trip, with stops inside it  
Taps: Icon button → H1-2 · Icon button → H4-6 · Summary → H3-16 · Add a stop / Pai — Dates not set → H3-17 · Bangkok £312 1–6 Mar · 6 days £52 a day / Chiang Mai £96 7–28 Mar · day 3 Now £32  → H3-18  
Opened from: H3-15, H3-17, H3-18

**H3-17** · Add a stop  
Taps: Icon button → H1-2 · Icon button → H4-6 · Summary → H3-17 · Done / Add stop → H3-16  
Opened from: H3-15, H3-16

**H3-18** · Tap a stop: that place's spending  
Taps: Icon button → H3-16  
Opened from: H3-16

**H3-19** · ★ NEW SCREEN · EMPTY STATE · During a trip, nothing spent yet  
Taps: Icon button → H1-2 · Icon button → H4-6 · Summary → H3-19 · Expenses → H3-11 · Add a cost → H3-7 · Add expense → CT2 · Take out cash → H3-14  
Opened from: — (empty state of H3-5 on day 1)

**H3-11b** · ★ NEW SCREEN · Japan: Expenses tab  
Taps: Icon button → H1-2 · Icon button → H4-6b · Summary → H3-6 · Icon button → B10  
Opened from: CT2j, H3-6, H3-7, H3-8

**H3-5n** · Pattern: a trip with no budget, just tracking (old H3-5, Taiwan numbers as an example)  
Taps: Icon button → H1-2 · Icon button → H4-6 · Summary → H3-5n · Expenses → H3-11 · Set a budget → H4-10  
Opened from: — (pattern kept, nothing links here)


### H4 · Trips: after the trip, and managing it

**H4-1** · Ended, no budget  
Taps: Icon button → H1-2 · Icon button → H4-6 · Summary → H4-1 · Expenses → H3-11  
Opened from: — (trip end date, no budget)

**H4-2** · Trip ended with money left: question card, “Where should the rest go?”, Move £158.20 + Decide later  
Taps: Icon button / Decide later → H1-2 · Icon button → H4-6 · Expenses → H3-11 · Move £158.20 → H4-3 · £30.35 cash still in your pocket NT$1,24 → H4-8  
Opened from: H4-8

**H4-3** · Moved: confirmation  
Taps: Icon button → H1-2 · Icon button → H4-6 · Summary → H4-3 · Expenses → H3-11  
Opened from: H4-2, H4-3c, H4-5b

**H4-4** · Ended over budget  
Taps: Icon button → H1-2 · Icon button → H4-6 · Summary → H4-4 · Expenses → H3-11  
Opened from: — (trip end date, over budget)

**H4-5** · A past trip  
Taps: Icon button → H1-2 · Icon button → H4-6 · Summary → H4-5  
Opened from: H1-2

**H4-6** · Trip ⋯ menu  
Taps: Icon button → H1-2 · Icon button / Summary → H4-6 · Done → H3-5 · Edit name and dates / Change the budget → H4-10 · Add an expense from before the trip → CT2 · Delete trip → H4-7  
Opened from: H2-1, H3-10, H3-16, H3-17, H3-19, H3-5, H3-5n, H3-9, H4-1, H4-2, H4-3, H4-3c, H4-4, H4-5, H4-5b, H4-7

**H4-7** · Delete trip?  
Taps: Icon button / Delete trip → H1-2 · Icon button → H4-6 · Keep it → H3-5  
Opened from: H4-6, H4-6b

**H4-8** · Leftover cash: “What happened to it?”, Confirm + Decide later  
Taps: Icon button / Decide later → H4-2 · Confirm → H4-3c  
Opened from: H4-2

**H4-3c** · ★ NEW SCREEN · Cash kept: H4-3 with two green lines, left over moved and £30.35 cash kept, + toast (from LX8)  
Taps: Icon button → H1-2 · Icon button → H4-6 · Summary → H4-3 · Expenses → H3-11  
Opened from: H4-8

**H4-5b** · ★ NEW SCREEN · Taiwan, coming back later: H4-5 rows for the left over and the cash (from LX9)  
Taps: Icon button → H1-2 · Icon button → H4-6 · Summary → H4-3 · Expenses → H3-11  
Opened from: — (H4-2 when you come back after choosing)

**H4-9** · ★ NEW SCREEN · EMPTY STATE · No past trips yet  
Taps: Icon button → B1 · Add a trip → H1-3 · 🇹🇼 Taiwan Day 10 of 43 · £312.40 spent £ → H3-5 · 🇯🇵 Japan 4–18 Apr · saved £800 of £2,000 → H2-2  
Opened from: — (empty state of the Past list)

**H4-6b** · ★ NEW SCREEN · Japan: trip ⋯ menu  
Taps: Icon button → H1-2 · Icon button / Summary → H4-6b · Done → H3-6 · Edit name and dates / Change the budget → H4-10b · Add an expense from before the trip → CT2j · Delete trip → H4-7  
Opened from: H2-2, H2-3, H2-4, H3-11b, H3-6, H3-7, H3-8

**H4-10** · Edit trip: Taiwan  
Taps: Icon button / Save changes → H3-5 · Flights Paid from the pot before you lef / Stay Paid from the pot before you left £ → H1-12 · Add a cost → H1-11  
Opened from: H3-11, H3-11s, H3-5, H3-5n, H4-6

**H4-10b** · ★ NEW SCREEN · Edit trip: Japan  
Taps: Icon button / Save changes → H3-6 · Flights Booked and paid £500 Booked ✓ → H1-12 · Add a cost → H1-11  
Opened from: H4-6b


### H5 · Trips: the spending chart for any length

**H5-1** · Long trip: one bar per week  
Taps: Icon button → H1-2 · Icon button → H5-2  
Opened from: H5-2

**H5-2** · Tap a week: its days  
Taps: Icon button → H1-2 · Icon button → H5-2 · Done → H5-1 · See this week's expenses → H3-11  
Opened from: H5-1

**H5-3** · During a long trip  
Taps: Icon button → H1-2  
Opened from: — (chart state of a running long trip)

**H5-4** · Very long trip: one bar per month  
Taps: Icon button → H1-2  
Opened from: — (chart for trips over ~4 months)

**H5-5** · Short trip  
Taps: Icon button → H1-2  
Opened from: — (chart for 1–3 day trips)

**H5-6** · One huge day, empty days, a refund  
Taps: Icon button → H1-2  
Opened from: — (chart edge cases)


### I · Settings

**I1** · ★ NEW SCREEN · Settings  
Taps: Budget dates When each budget starts 24t → I6 · Language and currency English · £ Pound → I2 · Appearance Light or dark System → I8 · Recurring payments Bills and subscriptio → E2 · Trips Spending while you're away 5 → H1-2 · Account Email, download your data, delet → I3 · Privacy What we keep and what Claude rea → I4 · Help and feedback How things work, tell  → I5 · Sign out → A1 · Expenses → B1 · Budget → D1 · + → C1  
Opened from: A4, B1, B11, B13, B1s, B2, B3, B4, B5, B6, B7, B7a, B7b, B8, B9, C1, CT1, D1, D10, D11, D1b, D1c, D1i, D1t, D2, E3, E4, E6, E6n, E6y, F1, F2, F7, G1, G2, G6, H3-1, H3-2, H3-3, H3-4, I2, I3, I4, I5, I6

**I2** · ★ NEW SCREEN · Language and currency  
Taps: Icon button → I1 · Home currency £ Pound sterling → PK2  
Opened from: I1

**I3** · ★ NEW SCREEN · Account: export and delete  
Taps: Icon button → I1  
Opened from: I1

**I4** · ★ NEW SCREEN · Privacy  
Taps: Icon button → I1  
Opened from: I1

**I5** · ★ NEW SCREEN · Help and feedback  
Taps: Icon button / Send → I1  
Opened from: I1

**I6** · ★ NEW SCREEN · Settings: budget dates  
Taps: Icon button / Save → I1  
Opened from: I1

**I8** · ★ NEW SCREEN · Appearance: System (default) / Light / Dark, on the list picker (PK2)  
Taps: —  
Opened from: I1


### DS · Design system

**PK1** · ★ NEW SCREEN · Date picker sheet: every Date, Next payday and Next payment row opens it  
Taps: —  
Opened from: A2, B10, C10, C10b, C2, C3, C4, C5, C6, C7, C8, C9, CT2, CT2j, CT4, CT5, CT6, E7, H3-12, H3-13, H3-14

**PK2** · ★ NEW SCREEN · TEMPLATE · List picker sheet: every “pick one” row opens it (example: Paid from)  
Taps: —  
Opened from: B10, C16, C2, C3, C4, C5, C6, C7, C8, C9, CT2, CT2j, CT4, CT5, CT6, E7, H3-12, H3-13, I2

### Loading states

**SL1** · ★ NEW SCREEN · Skeleton: Expenses loading  
Taps: Trips → H1-2 · Analytics → B7 · Budget → D1 · Settings → I1 · + → C1  
Opened from: — (loading state of B1)

**SL2** · ★ NEW SCREEN · Skeleton: Budget loading  
Taps: Saving → F1 · Debts → G1 · Expenses → B1 · Settings → I1 · + → C1  
Opened from: — (loading state of D1)

**SL3** · ★ NEW SCREEN · Skeleton: a trip loading  
Taps: Icon button → H1-2 · Icon button → H4-6 · Summary → H3-5 · Expenses → H3-11  
Opened from: — (loading state of a trip)
