# Run the app in Dublin, next to its database

- **Date:** 2026-12-24
- **Touched:** App
- **Pull request:** [#57](https://github.com/dveyomi/dveyomi/pull/57)
- **What:** The app runs in Dublin (`dub1`), next to Supabase in `eu-west-1`.
- **Why:** It ran in Washington DC, so every database query crossed the Atlantic. Opening Budget was expected to drop from about 1.5 s to 0.4 s.
