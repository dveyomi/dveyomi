# Pocket redesign: start here (15 Dec 2026)

David redesigned the whole app and built a new design system on the canvas
("Voice entries journey", https://claude.ai/artifact/Vm8irBABqmkKtrUrGAvCRh). This folder is a
snapshot of it, so a Claude session on any account can build it without the conversation it came
from.

## What's here
| File | What it is |
|---|---|
| `docs/superpowers/specs/2026-12-15-redesign-design.md` | The spec: why, the source of truth, the rules, every decision, the data questions |
| `docs/superpowers/plans/2026-12-15-redesign.md` | The plan: 14 tasks, one PR each |
| `docs/design/inventory.md` | Every board in flow order: route, NEW or redesigned, what each tap opens, design notes |
| `docs/design/design-system.md` | The design system in words, with the light and dark token table |
| `docs/design/rules.md` | Every rule we agreed, numbered R1–R111 (board DS8) |
| `docs/design/flows.md` | How the flows work: date and event triggers, each flow step by step, the full tap map (board DS9) |
| `docs/design/language.md` | Taiwan Chinese term list, tone rules and the new copy in both languages |
| `docs/design/changes-2026-12-15.md` | What changed on 15 Dec and why |
| `docs/design/boards/<ID>.png` | Every board as the canvas shows it, 390 px wide |
| `docs/design/source/<ID>.html` | Each board's markup, for exact sizes, colours and words (read as text; it needs the canvas runtime to run) |

## How to start (Claude Code, on a new branch)
1. `git checkout -b claude/redesign-2026-12-15` from `claude/gallant-maxwell-2gontg`.
2. Unzip the handoff pack at the repo root (it only adds files under `docs/`), then commit:
   `git add docs && git commit -m "docs: 15 Dec redesign snapshot, spec and plan"`.
3. Paste this prompt:

> Read `AGENTS.md`, `docs/START-HERE-redesign.md`, the spec `docs/superpowers/specs/2026-12-15-redesign-design.md` and the plan `docs/superpowers/plans/2026-12-15-redesign.md`, `docs/design/rules.md` and `docs/design/flows.md`. Then use superpowers:subagent-driven-development to implement the plan task by task, in order, starting with Task 1. Build every screen one to one from its board in `docs/design/boards/` and its source in `docs/design/source/`, using only components you build in `src/components/ds/` from `docs/design/design-system.md`. Never stand in the closest component from `src/components/ui/`. Don't skip the failing-test steps. Stop and ask me when a board, the design system and the code disagree, when a board needs data the app doesn't store, and at the end of every task (one PR per task, nothing merged without my yes).

Use `superpowers:executing-plans` instead if you want one session to do everything with one review at the end.

## When the canvas changes again
Re-export the boards (the same pack, newer date), replace `docs/design/`, and add the changes to
`docs/design/changes-<date>.md`. The structure checks in `e2e/boards.spec.ts` show which screens
drifted.
