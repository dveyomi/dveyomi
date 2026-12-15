# Chinese changes

Each string: key, before, after, why. Sections read on their own, then back-translated.

- common, dates, shell, auth, privacy, tripPrompt, ui, notices, kinds, allocation, names: read; natural Taiwan wording already, no change.
- `budget.leftToSpend`: 剩餘可花用 → 還能花. "Left to spend" in the glossary; shorter, how people say it.
- `budget.budgetLeft`: 剩餘預算 → 還能花. Same term as Left to spend.
- `budget.nothingAllocatedBody`: 在「設定新預算」中為每一筆可花用的錢指定用途。 → 到「設定新預算」，替每一筆錢決定用途。. Stiff, translated phrasing.
- `onboarding.basicsBody`: 建議預算週期和你固定收入的週期一致。 → 預算的週期最好跟你領薪水的時間一樣。. Plainer: says payday instead of "fixed income cycle".
- rest of onboarding and budget: read, natural, no change.
- category, debts: read, natural, no change. Kept 基金 and 定期付款 for now; flagged in the glossary for a native speaker.
- `saving.waitingBody`: …不會算進「剩餘可花用」 → …不算在「還能花」裡. Glossary term, plainer.
- `saving.toSpendingTitle`: 加到這個月的可花用金額 → 加回這個月可以花的錢. Less formal.
- `saving.toSpendingBody`: 會加進這期預算的「剩餘可花用」。 → 會加到這期的「還能花」。. Glossary term.
- `saving.addedToSpending`: …加到這個月的可花用金額 → …加回這個月可以花的錢. Same wording as the title.
- rest of saving: read, natural, no change.
- `review.takeFromNextBody`: 「剩餘可花用」會減少 → 「還能花」會少. Glossary term.
- `takeFromNext` → `從${current}的「還能花」扣`
- `wouldBeOver` → `分配的錢會比收入多 ${amount}`
- ``從本期（${range}）${next ? `及 ${next} 開始的下期` ` → `從這期（${range}）${next ? `和 ${next} 開始的下一期` : ""}起生效。過去的預算不會變。`
- `nextScopeExisting` → `這期不變。這些是 ${next} 起的預算。`
- `nextScopeNew` → `這期不變。新預算從 ${next} 開始。`
- rest of review, editor, checks, calendar: read, natural, no change.
- allRecurring: "所有固定付款" → "所有定期付款"
- addRecurring: "新增固定付款" → "新增定期付款"
- "地方稅", "能源費" → "地方稅", "水電瓦斯費"
- tripHint: "「自動」會依日期歸到對應的旅程。旅程只是標籤，你的預算不變。" → "選「自動」會依日期放進那段旅程。旅程只是分類，預算不變。"
- pausedSince: (date: string) => `暫停至 ${date}` → (date: string) => `暫停到 ${date}`
- 固定付款 → 定期付款 everywhere (glossary term); pausedSince matches pausedUntil.
- rest of expenseForm, repeat, recurring, actions: read, natural, no change.
- 旅行 (the noun for a trip record) → 旅程 in trips.datesNote, budgetLabel, tripChecks.budget; 旅行 kept where it's the verb (你在旅行嗎、旅行時).
- overview, voice, cash: read, natural, no change. 本期／下期 kept: natural for 'this/next budget'.
- trips.spendingMoney 旅費零用金 → 零用錢 (glossary)
- trips.setBudgetHint → 選填。先規劃，再為它存錢
- trips.spendingSum → `${budget} 扣掉已知費用 ${known}，分成 ${days} 天。會邊輸入邊更新。`
- trips.convertMoveHint → `${since} 起的 ${n} 筆花費 · 這筆錢會回到預算`
- rest of trips: read, natural, no change. Note: howLabel/formNote say a trip is only a label; that matches the English today and is revisited when Trips is aligned (Task 7).
- errors.overspendChoice → 請選擇超支的錢要從哪裡扣：下個月的「還能花」，或儲蓄基金。
- 可花用 kept where it means 'To spend' (money for the month after saving), which is a different idea from 還能花 'Left to spend'.
- importer, expenseChecks, tripChecks, settingsPage, feedback, errors, validation, settings: read, natural, no change.

## After the independent review
- Two ideas, two words: 可花用（的錢）= "spending money" (what the month has to spend after saving); 還能花 = "Left to spend" (the number on the Budget card). Put back 可花用 where the English says spending money: review.takeFromNext, errors.overspendChoice, saving.toSpendingTitle, saving.addedToSpending, budget.nothingAllocatedBody.
- review.wouldBeOver → 分配的錢會比可花用的錢多 ${amount} (it's measured against spending money, not income).
- onboarding.basicsBody → 預算的週期最好跟你固定收入進帳的時間一樣。 ("regular income", not only pay).
- recurring suggestion Energy → 電費瓦斯費 (UK energy bills are electricity and gas).
