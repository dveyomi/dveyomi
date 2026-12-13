# Step 1: Expenses header, calendar, recurring payments

Status: draft, waiting for David's approval.
Design source: the design canvas (claude.ai artifact "Ky5Rb42xcoZ24WoeSWGRbj"). Board numbers below are the canvas titles.
Rules: `docs/design-system-rules.md` applies to every screen here. Design notes on the boards are never built.

## Why
The Expenses header has four unlabelled icons. Recurring payments are hidden behind one of them, and nothing on the calendar shows what is still due. This step makes what is coming visible where you already look, with plain labels, without touching the database.

## Goals
1. The Expenses header has one labelled **Trips** button and nothing else (board T1a).
2. The calendar shows spending on past days and what is due on days ahead (boards CalD1, CalD3, CalD2, CalE1, CalE2).
3. Recurring payments are reached from **Coming up** on Expenses and from the **Left to spend** card on Budget, and both open one Recurring payments screen with Upcoming and All (boards Rec1a, Rec1b, RecList, RecAll).
4. Every empty state invites you to add recurring payments (boards Rec1e, Rec1f, RecEmpty).

## Non-goals (later steps)
- Trip banner, trip prompts, striped trip days on the calendar, "Add to Taiwan trip" in the + menu: step 5 (trips).
- "Pays off a debt" on recurring rows: step 4 (debts).
- Freed-money split when you skip a payment: backlog.
- Option 2 boards (Bills view, Rec2a–2c), Trips tab and travel mode (T2–T4): not chosen, never built.

## Constraints
- No database change. Everything uses what exists: `recurring_rules` (with `skipped_dates`, `paused_until`, `end_date`), `recurring_prices`, the existing skip, pause and detection actions.
- Words exactly as on the boards, checked with the UX copy skill. Recurring uses only "Left to pay" and "Paid". Every new line in English and Traditional Chinese.
- Shared components only (`SegmentedTabs`, `Card`, list rows, `ButtonLink`, `Icon`). Dividers only between rows. Empty states centred.
- Each screen checked against its board in light and dark mode, at phone and desktop width, before the pull request.

## What gets built

### A. Expenses header (T1a)
- Remove the Cash, Recurring and Import buttons. Keep one secondary button with the plane icon and the label **Trips**, shown with its label on phone too.
- Cash moves onto the Trips screen, as a **Cash** button in its header, so it is never more than two taps away. Step 5 then moves it inside each trip. It also stays reachable from the Add form when you pay with cash, as now.
- Import moves into the + menu as **Import from a file**, under Add by voice (T1d shows the order).

### B. Calendar card (CalD1, CalE1, CalE2)
- Under "Spent in this budget £X", one line: **£122.98 left to pay by 23 Dec**: the sum of recurring payments due from today to the end of the budget, with the date of the last one. Hidden when nothing is due. On day 1 of a new budget the line reads **Day 1 of 31** instead (CalE2).
- Past days and today: amount spent that day, as now.
- Days ahead with a recurring payment: the amount due in a dashed outline, so it never looks like money already spent.
- Edge cases (CalE1):
  - Big amounts shortened: £1,234 shows as **£1.2k**.
  - A day where refunds beat spending shows **+£20** in green, never a minus.
  - A recurring payment that was added automatically and is not checked yet shows **!** with the amount, in amber. (My call: the app already adds payments on their due date, so "due and not added" cannot happen; "added, not checked" is the state that needs your attention. Tapping opens it to check or edit.)

### C. Below the calendar (CalD1, CalD3, CalD2, CalE2)
- **Coming up** card: the next recurring payments in this budget, each row "Spotify · Due Tue 15 Dec · every month · £11.99", total on the right of the heading, last row **All recurring payments · 5 left to pay · £122.98** linking to the Recurring payments screen (Rec1a).
- **Recent** card: as now.
- Tap a past day: the list switches to that day's expenses, heading "4 expenses · Sun 6 Dec", **Show recent** to go back, and **Add expense on Sun 6 Dec** as the last row (CalD3). Already built; check it matches.
- Tap a day ahead: the list shows "Fri 18 Dec · Due" with that day's payments and two buttons, **Add it now** (logs it today if you paid early, and skips that date) and **Skip this month** (uses the existing skip) (CalD2).
- First day of a budget: Recent shows the empty state "A fresh budget starts today · Everything you add shows up on its day. Your first expense will appear here." with **Add an expense** (CalE2).
- No recurring payments at all: Coming up stays, as an empty state "Nothing coming up yet · Add rent, bills and subscriptions and they'll show here before they're due." with **Add a recurring payment** (Rec1e).

### D. Budget card (Rec1b, Rec1f)
- The Left to spend card ends with a row **£122.98 left to pay by 23 Dec · 5 payments** that opens the Recurring payments screen.
- With none set up, the row reads **Add your bills and subscriptions** and opens the same screen.

### E. Recurring payments screen (RecList, RecAll, RecEmpty)
- Header "Recurring payments" with a back button and a + to add one.
- Switch: **Upcoming** | **All** (shared `SegmentedTabs`).
- Upcoming: a summary card "This budget · 24 Nov – 23 Dec" with **Left to pay £122.98** and **Paid £950.00** side by side (no ring), then lists **Left to pay · by 23 Dec**, **Next budget · from 24 Dec**, **Paid**. Rows read "Due Tue 15 Dec · every month"; paid rows "Paid Tue 1 Dec ✓".
- All: grouped **Every month**, **Paying off** (instalments, "2 of 4 left"), **Every year**, **Paused** at the bottom, with a total line "£1,072.98 a month · £95 a year". Tapping a row opens the existing edit options (change amount, pause, skip next, end).
- First visit (none set up): "Add what you pay regularly · They'll show on the calendar before they're due, and your budget keeps money aside for them.", suggestion chips (Rent, Phone, Council tax, Energy, Netflix, Spotify, Gym, Insurance) that open the add form pre-filled, and **Add a recurring payment**.
- The "looks like it repeats" prompt and the Repeat row on the Add form already exist (Rec1g); check they match.

## Approaches considered
1. **Build on the existing recurring data and screens (chosen).** Reuse the rules, skip and detection logic, replace the screens and add the calendar pieces. No migration, lowest risk.
2. Add a separate "upcoming" table filled ahead of time. Rejected: it duplicates what the schedule already computes and needs a migration.
3. Show due payments only on the Recurring screen, not on the calendar. Rejected: the calendar is where you look, which is the point of this step.

## Left to the builder
- Exact component split, as long as shared pieces are reused and new ones go into `src/components/ui` when two screens need them.
- Test names and file layout.

## How it is checked
- Tests first for: the left-to-pay sum and last date, shortened amounts, refund days, day-ahead actions, empty states, divider rule, and every new string in both languages.
- Screenshot of each screen next to its board, light and dark, phone and desktop.
- Full test suite, type check, lint and production build clean before the pull request.
