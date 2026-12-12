# Overnight build progress

Steps run in order; each is its own branch stacked on the previous one, with its own PR.
Nothing is merged and the live database is untouched.

| Step | Branch | Status |
|---|---|---|
| 1. New colours, one switch style, budget card with pace bar, gradient + | claude/friendly-pasteur-w17o5g-colours | done, PR #5 |
| 2. Expenses screen | claude/friendly-pasteur-w17o5g-expenses | done, PR #6 |
| 3. Categories | claude/friendly-pasteur-w17o5g-categories | done, PR #7 |
| 4. Add manually (Expense and Saving tabs; Income waits for the owner) | claude/friendly-pasteur-w17o5g-add | done, PR #8 |
| 5. Voice entries (off until ANTHROPIC_API_KEY is set in Vercel) | claude/friendly-pasteur-w17o5g-voice | done, PR #9 |

## Calls made on the owner's behalf

- Step 1: the period dates sit inside the budget card next to the status badge.
- Step 1: the old arc gauge is removed everywhere (component, tests, design gallery); PaceBar replaces it in the gallery.
- Step 1: on wider screens the + button is solid periwinkle, because its "Add expense" text over the lilac end of the gradient would be hard to read.
- Step 2: "This budget / Last budget" in the period sheet are relative to today's budget period.
- Step 2: the full transactions list (search, filters) moved from the Analytics tab to a new All expenses page.
- Step 2: a tapped day shows all its expenses up to 7; from 8 it shows 6 and "Show N more".
- Step 3: existing categories get colours by name order until someone saves one, so no database update is needed.
- Step 3: Delete on the budget list opens the category's own screen on the delete question (that screen knows whether it is in use).
- Step 3: a new category's budget amount is set on the existing Edit budget screen, which opens straight after creating it.
- Step 3: icon names in the icon picker are read out in English to screen readers.
- Step 4: the Income tab is left out until the owner says what it should do.
- Step 4: the Saving tab uses the existing "add money to a fund" action, so it never changes the budget.
- Step 4: the four category chips are the first four by name (plus the chosen one); there is no usage history to rank by.
- Step 4: the top ✓ save button is gone; Save and Add another sit at the bottom on every screen size.
- Step 4: the + menu (Add by voice / Add manually) comes with step 5, since its voice option needs that step.
- Step 5: voice uses claude-opus-5-5 at low effort with a strict JSON answer. Server-side refusal fallbacks are not switched on: a refusal shows "We couldn't read that just now".
- Step 5: the review list shows amounts in the currency said; cash is priced in pounds when saved, from the withdrawal's rate.
- Step 5: entries are saved one by one in order; if one fails, the ones before it stay saved and the message says which failed.
