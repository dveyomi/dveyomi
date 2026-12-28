# Board sync: what live does that the boards don't (24 Dec 2026)

The consistency audit of 24 Dec changed the app in places where the boards say something else, or where no
board exists. David decided **the app is right and the boards should catch up**. This file lists every one,
so the canvas can be brought into line without touching the app again.

- **Who updates the boards:** a canvas session, using the prompt at the end. Nothing here changes the app.
- **Where the boards live:** "Voice entries journey", https://claude.ai/artifact/Vm8irBABqmkKtrUrGAvCRh
  (snapshot in `docs/design/boards` and `docs/design/source`).
- **When the canvas is updated:** re-export the snapshot into `docs/design/boards` and `docs/design/source`, run
  `npm run boards:compare`, and check each board below shows the app's state. Then tick it off here.

## Changes, by board

| # | Board | Live now | Board now | PR |
|---|---|---|---|---|
| 1 | **D2, D2o** (category ⋯ on Budget) | No name at the top of the menu: Edit · Move money · Remove from budget | Category name (12/600, Ink 2) above Edit | #47 |
| 2 | **D2, D2o, F2, G2** (every ⋯ menu) | The card is as wide as its longest item (never a fixed width), items on one line, left-aligned. 6 padding, items 10 from the edge, 10 gap, rows 44 | Fixed widths (236, 236, 220, 210); D2/D2o items 12 from the edge | #47 |
| 3 | **New: D3m** (⋯ on a category's own screen, D3) | Same menu as D2o: Edit · Move money · Remove from budget, or Delete category when nothing uses it. Only Edit for a category already removed from this budget | Not drawn | #46 |
| 4 | **New: D3r** (Remove from budget from D3) | Happens at once, no question. Goes to Budget with the D1r toast ("Grocery removed from budget · Its £312.43 spent still counts · Undo") | Not drawn (D1r shows the toast from Budget's own menu) | #46 |
| 5 | **H4-7** (Delete trip?) and **every delete question** | A bottom sheet (alertdialog), title and body as H4-7. Then the ds danger button full width, 52 tall: fill Card raised #EDEDF3 (dark #2A2B35), label red #C0262D (dark #FF8A8E), 17/600, "Delete trip". Under it a text button "Keep it", 15/600 periwinkle #4A5BD9 (dark #97A3FF) | A centred dialog; a filled red button with white text; "Keep it" in ink | #46 (made all the same; the trip one was already like this) |
| 6 | **New: delete questions with no board** | Same look as #5, the button naming what goes: **Delete category** ("Delete Grocery?"), **Delete fund** ("Delete Emergency savings?"), **Delete debt**, **Delete payment** (recurring, E7's ⋯ or form), **Delete withdrawal**, **Undo import** (C16's recent imports). A fund still holding money shows only **Close** | Not drawn | #46 |
| 7 | **New: B10-style Delete on Edit withdrawal** (cash withdrawal form) | Delete is the ds danger button to the left of Save, hugging its label; Save fills the rest (as on an expense, B10, and a recurring payment, E7) | Not drawn | #46 |
| 8 | **New: Leftover cash sheet from the Cash screen** | A sheet "Leftover TWD cash", Cancel top right. Body "NT$4,215 left, which cost £100.00." "What happened to it?": two choice cards, **I spent it** ("Adds one cash expense for all of it, dated today.") and **I changed it back** ("Enter what you got back. Any loss is added as an expense."). Then Category as words-only pills, then "You got back" (only for changed back), then one full-width **Confirm** | Not drawn (H4-8 is the trip's version, on a screen) | #48 |
| 9 | **B5, B6, B8, D4** (wording) | "budget", not "period": D4 "Budget amount"; B5/B6 picker heading "Budgets" (next to "Calendar months"); B5/B8 arrows "Previous budget" / "Next budget". Chinese unchanged (期) | "Budget each period", "Budget periods", "Previous period", "Next period" | #50 |

## Not changed: kept on purpose

- **Pence on spent money.** The audit said "£40" should be "£40.00". The boards drop ".00" on purpose (H4-2 "£690",
  D2 "£950 paid on 1 Dec", G2 "£80 of £160 paid"), and the app matches. Nothing to update.
- **The trip ⋯ menu is a sheet** (H4-6), unlike the other ⋯ menus. The board draws it that way and the app matches.

## Older differences

`docs/design/decisions-for-david.md` lists calls made while building the redesign, some of which also differ from a
board (for example H4-7's money, F2's Delete fund holding money). They aren't repeated here. Check that file when
syncing a board it names.

## Prompt for the canvas session

Paste this into a Claude session that can edit the canvas. It changes boards only.

```text
Update the "Voice entries journey" canvas (https://claude.ai/artifact/Vm8irBABqmkKtrUrGAvCRh) so its
boards match the live Pocket app. The app is right; change only the boards. Don't change any rule
that isn't listed here, and don't touch boards marked EXPLORATION or X-.

For every change: keep the board's existing data (names, amounts, dates), copy sizes and colours
from the canvas's own design system (DS4), add a light and a dark version where the board has one,
and add one line to Flow-HO.dc.html under a new heading "Synced to live, 24 Dec".

1. D2 and D2o: remove the category name at the top of the ⋯ menu. The menu starts with Edit.
2. D2, D2o, F2, G2 (and F1, G1, G6 where a ⋯ menu is open): the menu card fits its longest item
   instead of a fixed width. Items are one line, left-aligned, 44 tall; card padding 6; items 10 from
   the card's edge; 10 between icon and label; 18 icons. No name at the top of any menu.
3. New board D3m, next to D3: D3 with its header ⋯ open (grey 44 round ⋯ behind it). Menu: Edit,
   Move money, then a divider and "Remove from budget" in red with the minus-circle icon, exactly as
   D2o's items. Design note: "Delete category instead when nothing uses the category; only Edit
   when it was already removed from this budget."
4. New board D3r: what Remove from budget on D3m leads to. Budget (D1) with D1r's toast:
   "Eating out & Socialising removed from budget · Its £138.50 spent still counts · Undo". Design
   note: "No question first: Undo is the way back (R131, R138)."
5. H4-7: redraw as a bottom sheet, not a centred dialog. Grabber, title "Delete the Taiwan trip?"
   (20/600), body as now (15/22 Ink 2). Then a full-width 52-tall button, fill Card raised
   (#EDEDF3, dark #2A2B35), label "Delete trip" in red (#C0262D, dark #FF8A8E) 17/600. Under it a
   text button "Keep it", 15/600 periwinkle (#4A5BD9, dark #97A3FF). No header button.
6. New boards, one per delete question, all in the H4-7 sheet look from step 5 (name each after
   the board it opens from, with a "d" suffix):
   - D3d "Delete Grocery?", body "It isn't used anywhere else, so nothing else changes. This can't
     be undone.", button "Delete category".
   - F2d "Delete Emergency savings?", button "Delete fund". Variant F2h for a fund that still holds
     money: body "Emergency savings still holds £1,900.00. Withdraw it or move it to another fund
     first.", only a "Close" text button.
   - G2d "Delete Credit card?", body "Its payments stay as expenses in your budget.", button
     "Delete debt".
   - E7d "Delete Netflix?", body "No more payments will be added. Payments already added stay in
     your expenses.", button "Delete payment".
   - C16d "Undo this import?", body naming the file and how many expenses go, button "Undo import".
   - Edit withdrawal "Delete this withdrawal?", body "None of it has been spent, so nothing else
     changes.", button "Delete withdrawal".
7. New board "Edit withdrawal" (a cash withdrawal with nothing spent yet): the withdrawal form with,
   at the bottom, the grey danger "Delete" button on the left hugging its label and the primary
   "Save" filling the rest, as on B10.
8. New board "Leftover cash" (opened from the Cash screen's Leftover cash button): a bottom sheet,
   title "Leftover TWD cash", Cancel top right in periwinkle. Body "NT$4,215 left, which cost
   £100.00." Label "What happened to it?" then two choice cards: "I spent it" with "Adds one cash
   expense for all of it, dated today." and "I changed it back" (selected) with "Enter what you got
   back. Any loss is added as an expense." Then "Category" with words-only pills, then a "You got
   back" row (placeholder £0.00), then one full-width primary "Confirm". Chinese: 花掉了 / 換回來了,
   確認.
9. Wording, English only: D4's field label "Budget each period" becomes "Budget amount"; B5 and
   B6's picker heading "Budget periods" becomes "Budgets"; B5 and B8's arrow labels become
   "Previous budget" and "Next budget". Leave the Chinese (每期預算, 預算期間, 上一期) as it is.

When you're done, list every board you changed or added, with its ID.
```
