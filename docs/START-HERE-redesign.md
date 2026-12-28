# Pocket redesign: start here (updated 21 Dec 2026)

David redesigned the whole app on the canvas ("Voice entries journey",
https://claude.ai/artifact/Vm8irBABqmkKtrUrGAvCRh). This folder is a snapshot of it, so a Claude
session on any account can build it without the conversation it came from.

## What's here
| File | What it is |
|---|---|
| `docs/HANDOFF-2026-12-21.md` | **Read first.** Where the build is, the database, what will bite, calls waiting for David |
| `docs/superpowers/plans/2026-12-21-catch-up.md` | The plan from here: finish Task 10, bring in live's PR #28, new data, then the changed and remaining tasks |
| `docs/design/changes-2026-12-21.md` | Every change since 16 Dec, row by row: boards, rule, and redo / amend / new / database |
| `docs/superpowers/specs/2026-12-15-redesign-design.md` | The spec: why, the source of truth, what wins when sources disagree |
| `docs/superpowers/plans/2026-12-15-redesign.md` | The original 14-task plan (still holds where the catch-up plan doesn't change it) |
| `docs/design/inventory.md` | Every board in flow order: route, NEW or redesigned, what each tap opens, design notes |
| `docs/design/rules.md` | Every rule, R1–R138 (R114–R138 are new or final on 21 Dec) |
| `docs/design/flows.md` | Triggers, each flow step by step, what changed on 18–21 Dec, the full tap map |
| `docs/design/design-system.md` | The design system in words, with the token table (the toast and choice boxes updated 21 Dec) |
| `docs/design/language.md` | Taiwan Chinese terms, tone and every new string in both languages |
| `docs/release-checklist.md` | Migrations in order, with the 21 Dec renumbering |
| `docs/design/boards/<ID>.png` | Every board as the canvas shows it |
| `docs/design/source/<ID>.html` | Each board's markup, for exact sizes, colours and words (read as text) |

## How to bring this pack in
1. `git checkout claude/redesign-2026-12-15-t10 && git pull`.
2. Unzip the pack at the repo root. It only touches `docs/`.
3. Delete the boards that are gone: `git rm docs/design/boards/{B7,B7a,B7b,D9b-tip}.png docs/design/source/{B7,B7a,B7b,D9b-tip}.html`.
4. `git add docs && git commit -m "docs: 21 Dec design snapshot, catch-up plan"` and push.

## Prompt for the build session
> Read `AGENTS.md`, then `docs/HANDOFF-2026-12-21.md`, `docs/START-HERE-redesign.md`, the catch-up plan `docs/superpowers/plans/2026-12-21-catch-up.md`, `docs/design/changes-2026-12-21.md`, `docs/design/rules.md` and `docs/design/flows.md`. Work through the handoff's resume checklist first and tell me what you find. Then use superpowers:subagent-driven-development to carry out the catch-up plan in its order, starting with "Task 10 (finish)". Build every screen one to one from its board in `docs/design/boards/` and its source in `docs/design/source/`, using only `src/components/ds/`. Don't skip the failing-test steps. Never touch the hosted database and never merge into `claude/gallant-maxwell-2gontg`. Stop and ask me when a board, the rules and the code disagree, when a board needs data the app doesn't store, and at the end of every task (one PR per task, nothing merged without my yes).

## When the canvas changes again
Re-export the boards (the same pack, newer date), replace `docs/design/boards` and `docs/design/source`,
and add a new `docs/design/changes-<date>.md`. The structure checks in `e2e/boards.spec.ts` show
which screens drifted.
