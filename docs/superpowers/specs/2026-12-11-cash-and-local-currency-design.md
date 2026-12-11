# Cash and local currency: design

Status: agreed with David in conversation on 2026-12-11 (approach A, per-withdrawal rates). The calls marked "my call" were made by Claude; David can change any of them.

## Why

On trips David takes cash out of ATMs in the local currency and spends it where cards aren't taken. Today the app can't show:

- what that cash was spent on;
- how much the cash cost in pounds;
- which expenses were paid by card and which were paid in cash.

Every amount is entered in the home currency as charged to the card. Foreign-currency amounts were parked when trips were designed (spec 2026-11-20, §5.12).

David's model of cash, in his words: it's "still mine until I spend it". It's "a different pot", used only where cash is needed, while most spending stays on the card.

## Goals

- **Take out cash.** Record a withdrawal: the local amount received and the home amount the bank charged, fees included. The app shows the rate straight away.
- **Spend from the pot.** Log a cash expense in the local currency. It counts against the budget, in its category and on its day, converted at the rate of the cash actually used.
- **Oldest cash first, one rate per withdrawal.** Each withdrawal keeps its own rate. Cash spends use the oldest withdrawal first until it is used up. A spend that crosses two withdrawals is split between them, each part at its own rate.
- **See the pot.** Show each currency's cash: how much is left, in the local currency and its cost in home currency, and each withdrawal with its rate and how much of it is left.
- **Show how each expense was paid.** Mark every expense Card or Cash. Filter by it, and show the cash/card split on a trip.
- **Deal with leftover cash.** It stays in the pot by default. It can be marked as spent but not logged, or as exchanged back.

## Non-goals

- Live exchange rates, and converting card spending abroad. Card expenses stay in home currency, as charged.
- Bank accounts and balances. Taking cash out does not reduce any tracked balance, because none is tracked.
- Cash on recurring payments, or cash paid from a savings fund.
- Recording cash received from other people, as income or change. Only withdrawals fill a pot.

## Anti-goals (it fails if…)

- Cash counts twice, once at withdrawal and again when spent.
- Taking cash out changes Left to spend, Safe to spend or any category.
- A cash expense's pounds change later because of something else. Editing an expense or adding another withdrawal must not quietly re-price expenses already logged, which may sit in budgets that have been reviewed.
- Entering a cash expense needs maths or a rate lookup.

## Approaches considered

- **A. Cash is a pot, and counts when spent (chosen by David).** Accurate per category and per day, and it matches how he thinks about cash. Costs a pot model and leftover handling.
- **B. The withdrawal counts as spent, and cash spends break it down later.** Matches bank statements, but counts the money before it is spent. David rejected it.
- **C. A Card/Cash label only.** Cheap, but shows nothing about what the cash bought or its local amounts. Its label survives as part of A.

## How it works

### Pots and withdrawals

There is one pot per currency the user has taken cash out in, for example "Cash · THB". A pot is not stored: it is the user's withdrawals in that currency.

**A withdrawal has:**
- a date (today by default);
- a currency;
- the local amount received;
- the home amount charged;
- an optional note, such as "ATM, Bangkok airport".

**Rate.** The rate shows as "£1 = 45.45 THB": local units per one home unit, to 2 decimals. When the currency is the home currency (cash in pounds), there is one amount field and the rate is 1.

**Amounts.** Stored as integer hundredths, like every amount in the app. Currencies with no minor unit (JPY, KRW, TWD, VND…) are entered as whole units and stored ×100, as TWD is today. Currencies with three decimals (KWD, BHD, …) are not offered.

**Currency list.** The currencies the browser knows (`Intl.supportedValuesOf("currency")`) with at most 2 decimals, named in the user's language (`Intl.DisplayNames`). A new withdrawal defaults to the currency of the most recent withdrawal, else the home currency.

**Changing a withdrawal.** It can be edited or deleted only while none of its cash has been spent or written off. After that only the note can change, and the screen says why: "Some of this cash is already spent, so only the note can change."

### Spending cash

The expense form gains a **Paid with** choice, Card or Cash, just under the amount. It defaults to Card.

**Card** is exactly today's form.

**Cash** changes the form:
- The amount becomes a local amount with a currency select. The select lists the pots that have cash left, defaulting to the most recently used. It also offers any currency with a pot, so an edit can stay in its currency.
- Under the amount, a preview: "≈ £4.40 at £1 = 45.45 THB". When the spend crosses withdrawals it shows both lines, e.g. "100 THB at £1 = 45.45 · 200 THB at £1 = 44.80 · ≈ £6.66 in all".
- The "Paid from fund" row and Repeat are hidden. A cash expense can't be fund-paid or recurring.
- If the user has no pot with cash left, Cash shows "No cash to spend yet" and a **Take out cash** link instead of the amount.

**Allocation (oldest first).** Saving takes the local amount from the user's withdrawals in that currency that still have cash left. It goes in order of withdrawal date, then the time it was recorded. Each part's home amount is `round(part × home ÷ local)` of its withdrawal. The part that empties a withdrawal takes exactly what's left of that withdrawal's home amount, so a fully spent withdrawal always adds up to its charged amount. The expense's home amount, which is what the budget counts, is the sum of its parts.

Withdrawal dates don't restrict which cash a spend can use, because people log late. My call.

**Not enough cash.** The save is refused: "You have 4,800 THB in cash. Take out more cash first, or lower the amount." The form keeps everything typed.

**Editing a cash expense.** Saving returns its parts to their withdrawals, then takes the amount again oldest first. Usually that gives the same parts. It can differ only when the expense's own withdrawals were since emptied by others, and then only this expense changes. Switching Card ↔ Cash on edit is allowed.

**Deleting.** Returns its cash to the withdrawals it came from.

**Never re-priced.** Another expense's save, delete or new withdrawal never changes an existing cash expense's home amount. Only editing that expense can.

**Budget.** A cash expense is an ordinary expense in its category for its home amount. Totals, Safe to spend, trips, late changes to reviewed months and the analytics all treat it like any other, with no changes to them.

### Seeing cash

**Expenses header.** A **Cash** link sits next to Trips, Recurring and Import, and opens **Cash**:
- each pot as a card: "THB · 4,800 left · cost £105.60";
- its withdrawals, newest first, as "Tue 1 Dec · 5,000 THB for £110.00 · £1 = 45.45 · 4,800 left";
- the pot's cash expenses;
- a **Take out cash** button, and **Leftover cash…** in the pot's ⋯ menu.

**Expense rows.** Cash expenses say so: "Eating out · Cash 200 THB".

**Edit form.** A cash expense's edit form shows its parts and rates, as in the preview.

**Expenses → Analytics → Transactions.** Gains a **Paid with** filter (All, Card, Cash) next to the category filter.

**Trip screen.** Adds "Card £X · Cash £Y" under the total. It also shows "Cash left: 4,800 THB" for any pot in a currency used on the trip.

### Leftover cash (from the pot's ⋯ menu)

Leftover cash stays in the pot by default, ready for the next trip. Nothing prompts at the end of a trip. My call: trips end silently today, and a prompt can come later.

**Leftover cash…** offers two choices for everything left in the pot:

1. **"I spent it but didn't log it."** Choose a category. This creates one cash expense for all that's left, dated today, named "Cash spent, not logged", priced oldest first like any cash spend.
2. **"I exchanged it back."** Enter the home amount received.
   - The leftover is written off its withdrawals, which empties the pot.
   - If its cost was more than what was received, the difference becomes one card expense named "Currency exchange", dated today, in a category the user chooses.
   - A gain records nothing, because the budget only tracks spending. My call.

### Bank imports

A CSV row whose name looks like a cash withdrawal (contains "ATM", "cash withdrawal" or "cash machine", case-insensitive) starts **unticked**, with "Looks like a cash withdrawal: add it under Cash with what you got". That keeps it from counting as spending.

The row isn't turned into a withdrawal automatically, because the statement doesn't say how much local cash came out. My call: this keeps the import simple and avoids guessing.

## Data

Built in migration `0016_cash.sql`.

**New `cash_withdrawals` table:**
- `id`, `user_id`, `date`
- `currency` (3 capital letters)
- `local_amount` and `home_amount`: hundredths, 1 to 10,000,000,000 local and 1p to £10m home
- `written_off`: hundredths written off by "exchanged back", default 0
- `note` (≤100 characters)
- `created_at`
- the usual RLS, and `unique (id, user_id)`

**`transactions` gains:**
- `paid_with` (`card` | `cash`, not null, default `card`)
- `cash_currency` and `cash_amount`
- Checks:
  - cash has both the currency and the amount, and card has neither;
  - cash has no fund and no recurring rule.

**New `cash_spends` table:** (`user_id`, `transaction_id`, `withdrawal_id`, `local_amount`, `home_amount`). The transaction foreign key deletes its parts with it. The withdrawal foreign key refuses to delete a withdrawal that has parts.

**Withdrawal functions** (security invoker, like the rest):
- `save_cash_withdrawal` creates or edits a withdrawal, refusing to change amounts, date or currency once it has parts or a write-off.
- `delete_cash_withdrawal` is refused once it has parts or a write-off.

**`save_expense`** gains `p_paid_with`, `p_cash_currency` and `p_cash_amount`. For cash, it:
- locks the user's withdrawals in that currency;
- frees this expense's parts;
- allocates oldest first;
- sets `amount_pence` to the sum;
- refuses when there isn't enough cash, with a distinct error code carrying the cash left.

**`close_cash(p_currency, p_how, p_category_id, p_home_received)`** does both leftover choices in one transaction.

**Home currency** is the profile's currency, GBP or TWD, as for every amount today. Changing it later relabels cash home amounts without converting them, like every other amount. My call, matching the existing rule.

**Export and deletion.** The data export and account deletion cover the two new tables. `src/lib/data/account.ts` lists every user table.

## Left to the builder

- Exact component structure, routes under `/expenses/cash`, and test layout.
- The error codes used for "not enough cash" and "withdrawal already used".
- Rounding of the rate display, beyond "2 decimals".
- Whether the client preview runs the same oldest-first calculation as the server, from a shared pure function, or asks the server. The server is the authority either way.
- All new copy in both English and Traditional Chinese, matching existing tone.
