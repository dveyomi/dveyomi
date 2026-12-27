# Home-screen app: keep every page inside the app on iPhone

- **Date:** 2026-12-25
- **Touched:** App
- **Pull request:** [#58](https://github.com/dveyomi/dveyomi/pull/58)
- **What:** The manifest link and home-screen tags are written straight into `<head>`.
- **Why:** #43 didn't work: Next put the link in `<body>`, where Safari doesn't look. Re-add the home-screen icon after this.
