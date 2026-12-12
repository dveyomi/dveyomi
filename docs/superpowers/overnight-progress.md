# Overnight build progress

Steps run in order; each is its own branch stacked on the previous one, with its own PR.
Nothing is merged and the live database is untouched.

| Step | Branch | Status |
|---|---|---|
| 1. New colours, one switch style, budget card with pace bar, gradient + | claude/friendly-pasteur-w17o5g-colours | done, PR open |
| 2. Expenses screen | claude/friendly-pasteur-w17o5g-expenses | next |
| 3. Categories | claude/friendly-pasteur-w17o5g-categories | to do |
| 4. Add manually (Expense and Saving tabs; Income waits for the owner) | claude/friendly-pasteur-w17o5g-add | to do |
| 5. Voice entries (off until ANTHROPIC_API_KEY is set in Vercel) | claude/friendly-pasteur-w17o5g-voice | to do |

## Calls made on the owner's behalf

- Step 1: the period dates sit inside the budget card next to the status badge.
- Step 1: the old arc gauge is removed everywhere (component, tests, design gallery); PaceBar replaces it in the gallery.
- Step 1: on wider screens the + button is solid periwinkle, because its "Add expense" text over the lilac end of the gradient would be hard to read.
