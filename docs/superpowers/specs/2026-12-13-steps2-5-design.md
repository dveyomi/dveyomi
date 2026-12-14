# Steps 2–5: smart categories, Saving tab, Debts tab, Trips

Status: draft, waiting for David's approval (one approval covers all four steps).
Design source: the design canvas (claude.ai artifact "Ky5Rb42xcoZ24WoeSWGRbj"), board numbers as titled there. Design notes on boards are never built.
Applies to every step: `docs/design-system-rules.md`, the UX copy rule, both languages, shared components, screenshot check against each board (light/dark, phone/desktop) before the pull request, full suite + types + lint + build clean.

## How the overnight build runs
- Order: step 1 → 2 → 3 → 4 → 5. Each step branches from the previous step's branch and opens its own pull request, so they merge in order.
- Each step first writes its own detailed plan in `docs/superpowers/plans/` from this spec, then builds it test-first, then checks it against the boards.
- Database changes: written as new migrations (0017 onwards) and tested on the local database only. **Never applied to the live database** until David says yes, one at a time, in the morning.
- Nothing is merged. A step that hits a question only David can answer records it in the pull request and the build moves to the next step if it does not depend on it.
- Calls made without David are listed in each pull request under "Calls I made".

---

## Step 2: Smart category suggestions (boards 12, 12b, 12c)
**Why:** typing an expense name should pre-pick the right category instead of showing the first four by name.
**What:**
- As you type the name on the Add form, the category chips reorder and one is pre-selected with a small "Suggested" label.
- Order of evidence: (1) your own history: the category you last used for the same name (case and spacing ignored); (2) keywords: a built-in list of common UK and Taiwan merchants and words (Tesco, Lidl, Waitrose → Grocery-type; Uber, TfL, bus → Transport-type; Nando's, coffee, Pret → Eating out-type), matched only against your own category names; (3) nothing: no pre-selection.
- The four chips show your most-used categories this budget (suggestion first), then More.
- No Claude call per keystroke. Voice already uses Claude for categories.
**Database:** none.
**Done when:** a name you've used before picks its last category; a new "Tesco Metro" picks your grocery category; unknown names pick nothing; changing the pick is one tap.

## Step 3: Saving tab restyle (boards 13–13e)
**Why:** funds should look and work like spending categories.
**What:**
- Saving tab: summary card "Saved in your funds £X" with the waiting-to-move prompt; **Funds** heading with **Add fund**; groups **Saving towards** (and, after step 5, **Trips**); each fund a row with icon, colour bar, "62% of £2,000 · by Jun 2027" and ⋯.
- ⋯ menu: Add money, Withdraw, Move to another fund, Edit, Delete fund.
- Fund screen: balance, progress card, "Put in about £50 a month to get there by June 2027", Add money / Withdraw, Money in and out.
- Add fund mirrors Add category: icon picked from the name, colour, target, by, each budget.
- Icons from the one icon set (Lucide), never emoji.
**Database (migration 0017):** add to `funds`: `icon text`, `colour text`, `kind text not null default 'saving' check (kind in ('saving','trip'))`. Existing funds get colours picked from the palette in name order, icons from the name.
**Done when:** every fund shows icon, colour and progress; the monthly line is (target − saved) ÷ months to go, rounded up to the pound, hidden without a target date.

## Step 4: Debts tab (boards 14–14f)
**Why:** debts are money you owe, not savings; paying one should count in your budget once.
**What:**
- Budget gets a third tab, **Debts**: total left to pay, then one row per debt (name, left to pay, bar, "£100 a month" or "by 5 Jan"), ⋯ menu, debt screen, Add debt, empty state (boards 14–14f).
- Paying a debt is an expense in your Debts category; the Add form asks **Which debt?** and that one entry counts in the budget and brings the debt down (board 14d).
- A recurring payment can be linked to a debt, so each instalment brings it down; its recurring row shows "Pays off a debt: £80 left" (step 1's row gets this line).
- At £0 a debt is marked **Paid off** and moves to a Cleared list. No interest; **Adjust balance** corrects it.
- The existing "Debts repayment" fund and Debts category are kept; nothing is moved automatically. The pull request lists a suggested one-time tidy-up for David to approve.
**Database (migration 0018):** new table `debts` (id, user_id, name, icon, colour, owed_pence, paid_off_at, pay_by date null, monthly_pence null, created_at) with RLS like `funds`; `transactions.debt_id uuid null` and `recurring_rules.debt_id uuid null`, both referencing `debts (id, user_id)`. Left to pay = owed − sum of linked expenses.
**Done when:** logging a £40 Clearpay payment linked to its debt lowers both Left to spend and the debt's left to pay by £40, once.

## Step 5: Trips (boards in the Trips 1–5 rows, the flag screens 1e·1–1e·4, T1a–T1g, F-row option A)
**Why:** one place for a trip: plan it, save for it, spend on it, look back.
**Decided:** budget optional; no safety net; known costs grouped with a total (total hidden with one entry); multi-stop is option A (stops inside one trip); trips sit behind the labelled Trips button with a banner while away (option 1); cash lives inside trips; your Taiwan fund converts with option A (expenses already logged on the trip move into the trip's money, your budget gets them back); the trips explainer and the recap with badges are parked.
**What:**
- Trips list (1g): Now and coming up, Past; flag, name, dates, amount; dividers only between rows.
- New trip (1e–1g + flag screens): name with flag picked from the name (tap to change, search, plane for no match or several countries), dates, **Set a budget** switch.
- With a budget: total, known costs (flights etc., booked/paid), spending money, a day figure; the trip gets its own money (a fund of kind `trip`, shown under **Trips** on the Saving tab, tapping opens the trip); "Set aside £325 a month to have it all by 4 Apr" (E4 wording).
- Before / during / after Summary and Expenses tabs as on the boards; each-day chart by trip length (days ≤ 6 weeks, weeks to 4 months, months beyond; edge cases as on the Trips 5 row).
- During a trip: banner on Expenses and Budget ("🇹🇼 Taiwan · day 10 of 43 · £1,617.60 left · £48.25 a day · Open"); + menu says **Add to Taiwan trip**; expenses on trip dates go to the trip; spending from the trip's money is not counted in the monthly budget; the calendar stripes trip days with ✈.
- Prompts: "Spending abroad?" after the first foreign-currency expense (once per trip, Add a trip / Not now); "Is Taiwan a trip?" on a fund named like a place (Make it a trip / Keep as a fund).
- Cash: the Cash pages move inside each trip; the Trips-screen Cash button from step 1 goes.
- Stops (option A): a trip can have stops (place, flag, dates); the Summary shows the route with spending per stop.
- Leftover after a trip: ask where it goes, savings pre-selected.
- Conversion of the Taiwan fund: a one-time screen listing the fund (£1,930.00) and the trip expenses since 4 Dec to move, with one confirmation. Built and tested locally; run on live data only with David.
**Database (migration 0019):** `trips`: `flag text`, `budget_pence bigint null`, `fund_id uuid null` (the trip's money), `leftover_handled_at timestamptz null`; new `trip_costs` (id, user_id, trip_id, name, icon, planned_pence, paid_pence null, booked bool); new `trip_stops` (id, user_id, trip_id, place, flag, start_date, end_date); `cash_withdrawals.trip_id uuid null`. All with RLS like `trips`.
**Done when:** a trip with a £2,000 budget, £500 flights paid and 15 days shows £100 a day before it starts; during it the banner and day figure follow spending; after it, plan vs spent and the leftover question appear; the monthly budget does not count spending paid from the trip's money.

## Approaches (all steps)
1. **One step per pull request, in order, migrations held back (chosen):** each step can be reviewed and merged on its own; live data is only touched with David.
2. One big pull request: rejected, too hard to review and to undo.
3. Apply migrations overnight: rejected, live data changes need David's yes.

## Left to the builder
Component split, file names, test names and the keyword list's contents (within the examples above), as long as shared pieces are reused.
