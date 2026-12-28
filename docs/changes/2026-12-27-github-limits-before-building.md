# GitHub's limits are known before building, with a push guard

- **Date:** 2026-12-27
- **Touched:** Docs · Code
- **Pull request:** [#73](https://github.com/dveyomi/dveyomi/pull/73)
- **What:** A section at the top of `AGENTS.md`, "Before you write code: what GitHub rejects": files of 400 lines, complexity 20, no unused code, `code-limits.json`, start from the latest live branch. `npm run check` runs exactly what GitHub runs. A push guard (`.githooks/pre-push`, switched on by `npm install`) runs types, lint and unused code before every push and refuses it if one fails.
- **Why:** The limits were at the bottom of `AGENTS.md` under Tests, and nothing said to check before pushing, so sessions found out when GitHub failed the pull request (#68 did twice on 27 Dec).
