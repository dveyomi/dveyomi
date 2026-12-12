# Voice entries: design (step 5 of 5)

Agreed on the canvas (voice journey, screens 1–6) with the owner's choice of the **keyboard mic**.

- **The + menu**: pressing + swells it; releasing opens **Add by voice** (nearest the thumb) and **Add manually**,
  each bouncing in a moment apart, over a dimmed screen. + again, the dimmed screen or Escape closes it.
- **/expenses/voice**: a text box; the phone keyboard's mic does the listening (any language it supports).
  Chips say what it assumes: today unless a day is said, local-currency amounts are cash, other amounts card.
- **Claude** (`claude-opus-5-5`, low effort, strict JSON schema) turns the text into entries: name (mishearings
  fixed), amount (corrections kept), currency, category from the user's list, date. Every answer is checked
  before it is shown; nothing is saved without the review.
- **Review**: each entry ticked, its amount and Cash/Card, editable name and category, a warning when there is no
  cash in that currency; a total; **Save N expenses** saves them in order like the Add form, and says which one
  failed if one can't be saved.
- **Off until set up**: without `ANTHROPIC_API_KEY` in the server's environment the screen says so and nothing is sent.

Approaches: (1) **keyboard mic + Claude (chosen)**; (2) an in-app mic using the browser's speech recognition —
patchy support; (3) a pattern reader without AI — breaks on natural speech.
