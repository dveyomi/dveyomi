# Spacing on one scale, two card sizes, and chart bar corners

- **Date:** 2026-12-28
- **Touched:** App · pocket.css · Docs
- **Pull request:** [#80](https://github.com/dveyomi/dveyomi/pull/80)
- **What:** Every padding, margin and gap in the app is now on the scale 2, 4, 8, 12, 16, 20, 24, 28, 32: the 6, 10 and 14 px in-between steps (197 places in 76 files) moved to their agreed values. Fields, rows, cards and banners are 16 inside; pills, tips and compact cards 12; an icon and its label 8; two buttons side by side 8; card buttons 24, as bottom buttons. The + menu's actions are 16 · 8 · 16, 12 apart. The trip chart's bars have 4 px top corners, 2 px once there are 26 or more bars (they were 8 and turned into domes on long trips). A test now fails on any spacing off the scale.
- **Why:** David's decisions of 28 Dec after the board/app audit, checked against Material, Atlassian, Polaris, Carbon and Primer (none has 10 or 14).
- **pocket.css:** `3289821b1f59` · Canvas: updated, version `1798450281-d36b`
- **Details:** [docs/design/audit/2026-12-28-off-system-values.md](../design/audit/2026-12-28-off-system-values.md)
