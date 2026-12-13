# Step 2: Smart category suggestions — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Typing an expense name pre-picks the right category (your history first, then a built-in keyword list), and the chips show your most-used categories.

**Architecture:** A pure calc function picks a category from a name, the user's last category per name, and keyword groups matched against the user's own category names. A data loader reads the history and this budget's usage. The Add form calls the calc on every name change (no network) and passes the result and the usage order to `CategoryChips`.

**Tech Stack:** Next.js, React, Supabase, Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-13-steps2-5-design.md` § Step 2 (approved 13 Dec), boards 12, 12b, 12c.

## Global Constraints

- No database migration. No Claude call per keystroke.
- Names compare with `nameKey` (trimmed, lower case, single spaces).
- A category the user tapped is never replaced by a suggestion.
- New words in `en-GB.ts` and `zh-TW.ts`. Follow `docs/design-system-rules.md`.
- Commits end with the session's Co-Authored-By and Claude-Session lines.

## Review Focus

1. A history hit beats a keyword hit ("Tesco" last filed under Gifts stays Gifts).
2. Keywords only pick a category whose own name matches the group ("Tesco Metro" picks "Grocery", "Groceries" or "Food shop"; picks nothing if the user has none of those).
3. Clearing or changing the name removes a suggestion the form made, but not a tap.
4. Editing an existing expense never auto-changes its category.
5. A suggested category outside the first four still shows as the first chip.

---

### Task 1: Calc: suggest a category from a name

**Files:** Create `src/lib/calc/suggestCategory.ts`, `src/lib/calc/suggestCategory.test.ts`; export from `src/lib/calc/index.ts`.

**Interfaces:**
- Produces: `suggestCategory(name: string, lastByName: ReadonlyMap<string, string>, categories: { id: string; name: string }[]): string | null`.
- Keyword groups (each: merchant words, and a pattern for the user's category name): grocery (tesco, sainsbury, lidl, aldi, waitrose, asda, morrisons, co-op, m&s food, ocado, iceland, 全聯, 家樂福, 頂好 → /grocer|food shop|supermarket|食品|雜貨|超市/), transport (uber, tfl, bus, train, tube, trainline, bolt, taxi, petrol, 捷運, 高鐵, 台鐵, 公車, 計程車 → /transport|travel|commute|交通/), eating out (nando, pret, costa, starbucks, coffee, mcdonald, kfc, deliveroo, just eat, restaurant, lunch, dinner, 咖啡, 餐廳, 便當, 夜市 → /eat|restaurant|dining|food out|social|餐/), fun (cinema, netflix, spotify, game, 電影 → /fun|entertain|leisure|娛樂/), health (boots, pharmacy, gym, dentist, 藥局 → /health|gym|fitness|grooming|personal care|健康/).

- [ ] Failing tests: history hit by nameKey ("  TESCO " → id last used); history beats keyword; "Tesco Metro" → Grocery; "Uber to airport" → Transport; unknown "Zzz" → null; keyword with no matching category → null; empty name → null.
- [ ] Run `npx vitest run src/lib/calc/suggestCategory.test.ts`. Expected: FAIL.
- [ ] Implement; whole-word, case-insensitive merchant match (Chinese by substring).
- [ ] Run. Expected: PASS. Commit "Calc: suggest a category from an expense name".

### Task 2: Data: category hints

**Files:** Modify `src/lib/data/transactions.ts`, `src/lib/data/transactions.db.test.ts` (or a new `categoryHints.db.test.ts`).

**Interfaces:**
- Produces: `loadCategoryHints(supabase: Db, today: IsoDate): Promise<{ lastByName: Record<string, string>; usage: Record<string, number> }>`. `lastByName`: nameKey → category of the newest expense with that name (last 400 expenses). `usage`: category → count of expenses in the budget containing today.
- [ ] Failing db test with two "Tesco" expenses in different categories (newest wins) and usage counts. Implement. PASS. Commit "Data: category hints from your history".

### Task 3: The Add form suggests

**Files:** Modify `src/components/CategoryChips.tsx`, `src/components/ExpenseForm.tsx`, `src/app/(app)/expenses/new/NewExpenseContent.tsx`, i18n files. Test `src/components/ExpenseForm.test.tsx`.

**Interfaces:**
- `CategoryChips` gets `order?: string[]` (ids, most used first) and `suggested?: string | null`. Chips: suggested first, then by `order`, then by name; four, then More. The suggested chip carries a small "Suggested" label (`m.expenseForm.suggested`; zh-TW "建議").
- `ExpenseForm` gets `hints?: { lastByName: Record<string, string>; usage: Record<string, number> }`. On name change (new expenses only): if the category was not tapped, set it to `suggestCategory(...)` (or clear it if that returns null and the form had set it).
- [ ] Failing tests: typing "Tesco Metro" picks Grocery with "Suggested"; a name used before picks its last category; tapping another chip then typing more keeps the tap; editing never auto-picks; chips ordered by usage.
- [ ] Implement. PASS. Commit "Add form: suggested category as you type".

### Task 4: Verify and open the pull request

- [ ] Screenshot the Add form at 390px against boards 12, 12b, 12c; fix differences.
- [ ] `npx vitest run`, `npx tsc --noEmit`, `npx eslint src`, `npm run build`, layout e2e. All clean.
- [ ] Push, open the PR (base: step 1 branch) with "Calls I made".
