# Bars no longer go blank when they slide to a new amount

- **Date:** 2026-12-27
- **Touched:** App · pocket.css · Canvas
- **Pull request:** [#74](https://github.com/dveyomi/dveyomi/pull/74)
- **What:** The slide's starting width is now `--bar-move-from`. `--bar-from` is only the bar's starting colour again. A test fails if a setting shared by both themes ever has the same name as a colour.
- **Why:** #69 stored the width under `--bar-from`, the colour's name, so a gradient bar that slid to a new amount (Left to spend after adding an expense, a trip's saved and left bars) lost its colour and drew blank until the screen was opened fresh.
- **pocket.css:** `91c3debe8a59` · Canvas: updated, version `1798381318-64b7`
