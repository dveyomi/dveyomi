# Form audit: every form against the new Add form

Date: 13 Dec 2026. First step of the backlog item "One form style everywhere".
Nothing has been changed yet; this is the list of differences.

## The standard (the Add expense / Add saving form)

Taken from `src/components/ExpenseForm.tsx` and `src/components/SavingEntry.tsx`.

| # | Part | How the standard does it |
|---|------|--------------------------|
| S1 | Top | ✕ on the left, title centred (or the Expense / Saving switch when it's a tab) |
| S2 | Amount | One big amount at the top (`AmountInput size="hero"`, "Tap to type"), opens the phone's number pad |
| S3 | Name / note | Text fields with no label above, just a placeholder ("What was it?", "Note") |
| S4 | Choices | Chips you tap (`CategoryChips`, `ChoiceChip`), with a "+ New …" chip at the end |
| S5 | Date | One date row: "Today, 13 Dec ›" (`DateRow`), the phone's own date picker on tap |
| S6 | Other options | White rows in one card, label on the left, value and › on the right (`RowGroup` + `SelectRow` / `InputRow`) |
| S7 | Explanation | One tinted line under the fields (lavender box) |
| S8 | Errors | A red notice at the top for the whole form, red text under the field for one field |
| S9 | Buttons | At the bottom, full width, large: Save (primary), Add another (secondary). On wide screens, right-aligned with a line above and a Cancel |
| S10 | Delete | Red Delete button on the edit version, with a confirm dialog |
| S11 | After saving | A "Saved" message with Undo |

## Each form and how it differs

Rated: **Big** (looks clearly like the old style), **Medium** (a few parts differ), **Small** (one or two details).

| Form | Where you see it | Rating | Differences from the standard |
|------|------------------|--------|-------------------------------|
| **New / edit trip** (`TripForm`) | Expenses → Trips → Add a trip | **Big** | Labels above every field instead of rows (S3, S6). Two separate start and end date boxes using the browser's date field, not the date row (S5). Error at the top is plain red text, not the red notice (S8). Buttons are small and right-aligned on phones (S9). Page has a "‹ Back" text link and a card around the form instead of ✕ and a title (S1). This is the one you spotted. |
| **Take out cash / edit withdrawal** (`WithdrawalForm`) | Expenses → Cash → Take out cash | **Big** | Date is the first field and uses the browser's date box (S5). Amount is a normal-sized field, not the big one (S2). Currency is a dropdown with a label above, not a row (S6). Buttons are small, right-aligned, with Cancel and a grey "Delete" (S9, S10). No ✕ at the top (S1). |
| **Add money / withdraw from a fund** (`FundMovementSheet`) | Saving tab → fund ⋯ → Add money / Withdraw | **Medium** | Opens as a bottom sheet (fine), but the amount is normal-sized (S2), the date is the browser's date box with a label (S5), note has a label above (S3), and the button is normal size, not large (S9). "Where the money goes" uses big option cards instead of chips (S4). |
| **Move money between funds** (`FundMoveSheet`) | Saving tab → fund ⋯ → Move | **Medium** | Same as above, plus "To" is a dropdown with a label above (S4/S6: other funds should be chips, like the Saving tab). |
| **New / edit fund** (`FundEditSheet`) | Saving tab → Add fund / Edit | **Medium** | Target amount is normal-sized; target date is the browser's date box (S5); labels above fields (S3). Will be replaced anyway by the Saving tab redesign (board 13e). |
| **Move savings sheet** (`MoveSavingsSheet`) | Budget → "£x waiting to be moved" | **Medium** | Three normal-sized amounts in a list; note with a label; mixes ghost, secondary and primary buttons. |
| **Edit a recurring payment** (`RecurringList` sheet) | Expenses → Recurring → tap one | **Medium** | Normal-sized amount (S2), two browser date boxes (S5), labels above fields (S3), five different button styles in one sheet (S9). |
| **Edit budget** (`BudgetEditor`) | Budget → Set new budget / Edit | **Medium** | Income is a normal-sized amount (S2), labels above fields; Save is large and full width (good). This screen is a list of category amounts, so it won't look exactly like the Add form; it should share the amount, rows and buttons. |
| **Allocations** (`AllocationEditor`) | Inside Edit budget and onboarding | **Small** | Each line is a name plus a small amount, which is right for a list. Only the "Add category" button style differs (secondary instead of the text link "+ Add category" used elsewhere). |
| **Leftover cash** (`LeftoverCashSheet`) | Cash → pot ⋯ → Leftover | **Medium** | "Spent but not logged / Exchanged back" are big option cards (S4); category is a dropdown with a label (S6); normal-sized amount (S2); sheet has no Cancel/Done in the header (`dismiss="none"`). |
| **Leftover money at month end** (`LeftoverPrompt`) | Month-end review | **Medium** | Option cards (S4) and labelled dropdowns (S6). Buttons are already large and full width (good). |
| **Overspend review** (`OverspendReview`) | Month-end review | **Small** | One normal-sized amount and a secondary button; fine for a review step, only the amount and button size differ. |
| **Voice review** (`VoiceEntry`) | + → Add by voice | **Small** | Already uses the date row and large buttons. The "Category" in the entry edit sheet is a labelled dropdown instead of chips (S4). |
| **Feedback** (`FeedbackForm`) | Settings → Feedback | **Small** | Label above the text box is right for a long message. Buttons are small and right-aligned (S9). |
| **Delete account** (`DeleteAccount`) | Settings | **Small** | A confirm sheet with a "type DELETE" field; fine as it is apart from button size. |
| **Onboarding: income and savings** (`onboarding/Income`, `Savings`) | First run | **Medium** | Income is a normal-sized amount with a label (S2), pay-day is a labelled dropdown (S6). Savings uses a toggle plus normal-sized amounts. |
| **Category form** (`CategoryForm`) | Budget → Add category / Edit | **Small** | Already redesigned: big icon, name, switch, colours, large Save. Matches. |
| **Saving tab entry** (`SavingEntry`) | + → Add manually → Saving | — | Part of the standard. |

## What repeats (and should become shared pieces)

1. **Browser date boxes** in 6 forms (trip ×2, withdrawal, fund ×3, recurring ×2). All should use `DateRow`. A trip needs a **date range row** ("4 – 18 Apr ›" opening one sheet), which doesn't exist yet: new shared piece.
2. **Normal-sized amounts** in 10 forms. The rule should be: the form's main amount is always `size="hero"`; only lists of amounts (budget lines, allocations) stay small.
3. **Dropdowns with a label above** (`Select`) in 7 places. Short lists (funds, currencies, leftover choices) become chips (S4); long lists (categories in voice, pay day) become `SelectRow` in a `RowGroup` (S6).
4. **Big option cards** (`RadioCards`) in 3 forms for 2–3 choices. These should become chips or the shared switch, as on the Add form.
5. **Buttons** in 9 forms are small and right-aligned on phones. All should use one shared footer: large, full-width primary at the bottom; secondary beside it; Delete in red on edit.
6. **The page around the form**: trip and cash pages use "‹ Back" and a card; the Add form uses ✕ and a centred title. One shared form-screen header.

Proposed new design-system pieces (to add to `docs/design-system-rules.md` when built):

- `FormScreen` — the ✕ + centred title top bar and page padding for any full-screen form.
- `FormActions` — the bottom button area (primary, optional secondary, optional Delete) used by every form and sheet.
- `DateRangeRow` — "4 – 18 Apr 2027 ›" with one sheet for start and end.
- A rule: the main amount in any form is the hero amount; `Select` with a label above is only for long lists inside settings.

Once these exist, these can be **removed or reduced**: browser date boxes in forms, `RadioCards` for 2–3 choices, and each form's own button layout.

## Suggested order

1. Shared pieces: `FormActions`, `FormScreen`, `DateRangeRow` (with tests).
2. **Big** ones: Trip form, Take out cash.
3. **Medium** ones: fund sheets (or fold into the Saving tab redesign), recurring edit, leftover cash, move savings, onboarding.
4. **Small** ones: button sizes and the voice category picker.

Each step should be compared side by side with the Add form in light and dark mode, as the design rules require.
