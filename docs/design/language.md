# Pocket: language and copy (15–21 Dec 2026)

The app speaks English (UK) and Traditional Chinese (Taiwan). `src/i18n/messages/en-GB.ts` is the source of the keys; `zh-TW.ts` must have every key (the type check fails otherwise; rule R100). This file keeps the Chinese natural and consistent while the redesign adds and changes copy.

## Write it, don't translate it

The Chinese must read like a Taiwanese app wrote it, not like English turned into Chinese. Match what the English **means** and how long it is, not its words or its sentence shape. Read every string out loud: if a Taiwanese friend wouldn't say it that way, rewrite it.

- Say it the way people talk about money in Taiwan: 記帳, 發薪, 入帳, 扣款, 要繳, 還有, 先跳過, 之後再決定.
- Short and plain. Drop words Chinese doesn't need: subjects (你) when it's obvious, 的 chains, "進行…", "…的動作", passive 被.
- Restructure instead of mirroring: "£1,529.25 spent of £3,886.23" is 「£3,886.23 中已花 £1,529.25」, not 「已花 £1,529.25 的 £3,886.23」.
- 你, never 您. No polite padding; 請 only where the English asks for something. No exclamation marks.
- Taiwan wording and Traditional characters: 設定, 資訊, 登入, 帳號 (never 设置, 信息, 账号). Language names in their own language: English, 繁體中文.
- Money and dates: amounts come in formatted (£4.50, NT$120); dates 12月13日, 12月13日（週日）, ranges 11月24日 – 12月23日. One half-width space between Chinese and a number, an amount or a Latin word (花了 £4.50, 還有 11 天). Full-width punctuation in sentences (，。：？「」).
- Buttons are short verbs, with the amount when the English has one (留給下期 £373.83).
- A question about what already happened gets 確認 (R17); a question about what to do gets an action.

Avoid → use instead:

| Translated-sounding | Natural |
|---|---|
| 需要採取行動 / 需要處理 | 待處理 |
| 稍後決定 | 之後再決定 |
| 稍後再設定 | 先跳過 |
| 剩下的錢要放到哪裡？ | 剩下的錢要怎麼處理？ |
| 這筆錢後來怎麼了？ | 剩下的現金後來呢？ |
| 已將 Netflix 設定為一筆定期付款 | 已把 Netflix 加入定期付款 |
| 您的預算已經被成功建立 | 預算設定好了 |

These drafts were written by Claude; before release, have a native Taiwanese speaker read the screens in the app (Task 13's Chinese compare images are made for that).

## Term list (one Chinese word per English term)

Where the current `zh-TW.ts` uses two words for one term, this list wins; the flow task that touches those keys aligns them.

| English | zh-TW | Note |
|---|---|---|
| Expenses (tab) · Budget · Settings | 支出 · 預算 · 設定 | existing |
| Spending · Saving · Debts (tabs) | 支出 · 儲蓄 · 債務 | |
| Trip(s) | 旅程 | existing |
| Analytics · Calendar | 分析 · 月曆 | |
| Left to spend | 還能花 | existing |
| Free to spend (D1i) | 可自由運用 | new |
| Essentials still to buy (D1i) | 預留給必要開銷 | new |
| Bills still due (D1i) | 預留給帳單 | new |
| £X a day · N days left | 每天可花 £X · 還有 N 天 | card line |
| £X in bills by 23 Dec · 5 payments | 12月23日前要繳 £X · 共 5 筆 | chip and card row |
| Coming up (recurring) · Coming up (trips) | 即將扣款 · 即將出發 | |
| Recurring payment(s) | 定期付款 | existing |
| Left to pay · Paid (recurring) | 待付 · 已付 | debts keep 待還 |
| Needs · Wants | 必要支出 · 想要支出 | existing |
| Category · Add category | 類別 · 新增類別 | existing |
| Fund · Add fund · Emergency savings | 基金 · 新增基金 · 緊急預備金 | |
| Move money · Set aside | 轉移金額 · 存起來 | existing |
| Spending money (trip) | 零用錢 | existing |
| Spending money (budget) | 可花用的錢 | decided in Task 9 |
| Paid from · Paid with · Card · Cash | 付款來源 · 付款方式 · 刷卡 · 現金 | align trips' filter 卡片 to 刷卡 |
| Take out cash | 提領現金 | existing |
| Left over | 還剩 | 還剩 £373.83 |
| Carry over £X | 留給下期 £X | new |
| Split it · Split £X | 分配 · 分配 £X | new |
| Decide later | 之後再決定 | new; every "later" choice |
| Not now | 先不要 | align trips' 稍後再說 |
| Action required | 待處理 | new pill |
| Review | 查看 | banner action; the screen title stays 回顧 |
| Confirm · Undo · Done | 確認 · 復原 · 完成 | existing |
| Over budget · On track · Tight | 超出預算 · 進度正常 · 有點吃緊 | Tight is new (amber, R12) |
| Trip · At home (tag) | 旅程 · 日常 | new; "At home" = not part of a trip |
| Not in a trip | 不算旅程 | new |
| Home currency | 主要幣別 | new; 幣別 alone stays for the field label |
| Language | 語言 | existing |
| Appearance · System · Light · Dark | 外觀 · 跟隨系統 · 淺色 · 深色 | new |
| Loading | 載入中 | skeleton group label (R110) |
| Set up later | 先跳過 | new |
| Account | 帳號 | align 帳戶 (the Account row is gone anyway) |

Default category names (seeded, not in the dictionary): Housing 居住 · Grocery 日常採買 · Eating out & Socialising 外食與社交 · Transport 交通 · Subscription 訂閱 · Shopping 購物 · Health and fitness 健康與健身 · Debts 債務.

## New copy from 15 Dec, with zh-TW

### Budget card, D1i, tooltip (Task 8)
| English | zh-TW |
|---|---|
| £189.86 a day · 11 days left | 每天可花 £189.86 · 還有 11 天 |
| £122.98 in bills by 23 Dec · 5 payments | 12月23日前要繳 £122.98 · 共 5 筆 |
| £1,529.25 spent of £3,886.23 | £3,886.23 中已花 £1,529.25 |
| £189.86 a day (sheet title) | 每天可花 £189.86 |
| Left to spend | 還能花 |
| Essentials still to buy | 預留給必要開銷 |
| Bills still due · 5 payments by 23 Dec | 預留給帳單 · 12月23日前共 5 筆 |
| Free to spend | 可自由運用 |
| Days left | 剩下天數 |
| Spend less today and tomorrow’s amount goes up. | 今天少花一點，明天就能多花一點。 |
| See all 9 expenses · Show less | 查看全部 9 筆 · 收起 |

### Leftover (Tasks 8 and 11)
| English | zh-TW |
|---|---|
| Last budget ended · £373.83 left over | 上期預算結束了 · 還剩 £373.83 |
| Action required · Review | 待處理 · 查看 |
| You spent £3,512.40 of £3,886.23 | £3,886.23 中花了 £3,512.40 |
| Where should the rest go? | 剩下的錢要怎麼處理？ |
| Next budget · A fund · Split it | 下期預算 · 基金 · 分配 |
| Carry over £373.83 · Split £373.83 · Move £158.20 | 留給下期 £373.83 · 分配 £373.83 · 轉出 £158.20 |
| Decide later | 之後再決定 |
| What happened to it? (cash) | 剩下的現金後來呢？ |
| I still have it · I changed it back · I spent it | 還留著 · 換回英鎊了 · 花掉了 |
| Confirm | 確認 |
| You spent £3,071.80 of your £3,230 plan | 計畫 £3,230，實際花了 £3,071.80 |

"I changed it back" names the home currency: 換回英鎊了 for GBP, 換回新台幣了 for TWD.

### Recurring (Task 9)
| English | zh-TW |
|---|---|
| Is Netflix a monthly payment? | Netflix 是每個月都要付的嗎？ |
| You paid £10.99 on 20 Sep, 20 Oct and 20 Nov. | 9月20日、10月20日、11月20日 都付了 £10.99。 |
| Yes, add it · No | 對，加進去 · 不是 |
| Netflix is now a recurring payment | 已把 Netflix 加入定期付款 |
| £10.99 a month · next on 20 Dec | 每月 £10.99 · 下次 12月20日扣款 |
| Okay, we won’t ask about Netflix again | 好，之後不會再問 Netflix |
| It stays a one-off expense | 這筆還是單次支出 |

### Adding and voice (Task 10)
| English | zh-TW |
|---|---|
| Saved · £4.50 · Eating out | 已記下 · £4.50 · 外食 |
| 8 to your Taiwan trip · 1 to your budget | 8 筆記在台灣旅程 · 1 筆記在預算 |
| 🇹🇼 Trip · At home | 🇹🇼 旅程 · 日常 |
| Not in a trip | 不算旅程 |
| Date for all | 統一日期 |

### One category over, and Starts short (David, 16–17 Dec)
| English | zh-TW |
|---|---|
| 1 category over · 2 categories over | 1 個類別超支 · 2 個類別超支 |
| £12.40 over | 超支 £12.40 |
| £172.40 of £160 | £160 中已花 £172.40 |
| Edit · Move money · Delete category | 編輯 · 轉移金額 · 刪除類別 |
| Move £12.40 | 轉移 £12.40 |
| Starts £84.20 short (pill and sheet title) | 這期少 £84.20 |
| Your last budget went £84.20 over. You chose to take it off this one. | 上期預算超支 £84.20，你選擇從這期扣。 |
| Your plan · Spending money for 1–31 Jan | 原本的計畫 · 1月1日 – 1月31日可花用的錢 |
| Over last budget · 1–31 Dec | 上期超支 · 12月1日 – 12月31日 |
| Left to spend · Done | 還能花 · 完成 |
| From 3 Jan this pill shows how your spending is going instead. | 1月3日起，這裡會改成顯示你的花費進度。 |
| £84.20 less, because the last budget went over (screen reader) | 少了 £84.20，因為上期超支 |

Check the layout in both languages with a long amount.

### Payments added automatically (David, 17 Dec)
| English | zh-TW |
|---|---|
| Automatic | 自動扣款 |
| Added automatically on its due day | 扣款日自動記上的 |

### Getting started and Settings (Task 7)
| English | zh-TW |
|---|---|
| English ⌄ (language button) | 繁體中文 ⌄ when Chinese is on |
| Language · The app’s words, dates and numbers. | 語言 · 介面的文字、日期和數字都會跟著改。 |
| English (UK) · Traditional Chinese (Taiwan) | English · 繁體中文（台灣） |
| Set up your budget | 設定預算 |
| 3 short steps, about 2 minutes. Then Pocket shows what you can spend each day. | 只要 3 步，大約 2 分鐘。設定好後，Pocket 會算出你每天可以花多少。 |
| When you get paid · Payday, currency and income | 什麼時候發薪 · 發薪日、幣別和收入 |
| Your categories · Start with ours, change them any time | 支出類別 · 先用預設的，之後隨時能改 |
| Savings · Optional: put some aside each payday | 存錢 · 可略過：每次發薪先存一點 |
| Stop any time: what you’ve done is kept, and you carry on from Budget. | 中途離開也沒關係，進度會保留，之後可以從「預算」接著設定。 |
| Start · Set up later | 開始 · 先跳過 |
| When do you get paid? | 你什麼時候領薪水？ |
| Payday · Next payday | 發薪日 · 下次發薪日 |
| Home currency · Your budget is kept in this. Money abroad is changed into it. | 主要幣別 · 預算都用這個幣別計算，在國外花的錢會換算過來。 |
| How much comes in each payday | 每次發薪會入帳多少？ |
| Set up your budget · See what you can spend each day · Set up | 設定預算 · 看看每天可以花多少 · 去設定 |
| Spent in December | 12月已花 |
| Nothing added yet | 還沒有記帳 |
| No budget yet | 還沒有預算 |
| Tell us when you get paid and how much comes in. We’ll split it into categories and show what you can spend each day. | 告訴我們你什麼時候發薪、每次入帳多少，我們會幫你分好類別，算出每天可以花多少。 |
| Set up budget | 設定預算 |
| Appearance · System · Follows your phone · Light · Always light · Dark · Always dark | 外觀 · 跟隨系統 · 跟手機一樣 · 淺色 · 一直用淺色 · 深色 · 一直用深色 |

Currencies (decided 16 Dec): Pound sterling £ GBP, Euro € EUR, US dollar $ USD, New Taiwan dollar NT$ TWD, Japanese yen ¥ JPY and Nigerian naira ₦ NGN. The app stores GBP and TWD today, so adding the other four is a data change (allowed values, formatting, `currencyNames`, the trip exchange rates); Task 7 makes it. Names: 英鎊 · 歐元 · 美元 · 新台幣 · 日圓 · 奈及利亞奈拉.

### Decided 18–21 Dec (rules R121–R138)

Budget-side "Spending money" is 可花用的錢; 零用錢 stays the trip term (decided in Task 9). `{Name}` is the person's own category, fund or payment name, shown as they typed it.

**Payday and budget dates (Task 7, Task 8)**
| English | zh-TW |
|---|---|
| How are you paid? | 你的薪水怎麼發？ |
| On a date each month · The 24th, when you get paid | 每月固定日期 · 每月 24 號發薪 |
| On the last working day · For salaries paid at the end of the month | 每月最後一個工作日 · 適合月底發薪 |
| Every 4 weeks · On Thursdays, from 24 Dec | 每 4 週一次 · 從 12月24日起，每逢週四 |
| Day of the month · 24th | 每月幾號 · 24 號 |
| If payday is a weekend or bank holiday, your budget starts the working day before. You can change this in Settings. | 發薪日遇到週末或國定假日，預算會提前到前一個工作日開始。可以在「設定」裡修改。 |
| Budget dates · Payday, moved for weekends and bank holidays | 預算日期 · 發薪日遇假日會自動調整 |
| Each budget starts | 每期預算從哪天開始 |
| When it isn't a working day · Weekend or bank holiday · Day before | 遇到非工作日 · 週末或國定假日 · 提前一天 |
| The working day before · most employers | 提前到前一個工作日 · 大多數公司這樣發 |
| The working day after | 延到下一個工作日 |
| Don't move it · Start on the date, even at a weekend | 不調整 · 就算是週末也照原日期開始 |
| Bank holidays · England and Wales · Scotland · Northern Ireland | 國定假日 · 英格蘭和威爾斯 · 蘇格蘭 · 北愛爾蘭 |
| Months paid on a different day · December 20th · Add a month | 特定月份改日發薪 · 12月 20 號 · 新增月份 |
| Your next budget starts Fri 18 Dec: December pay is on the 20th, which is a Sunday. | 下期預算從 12月18日（週五）開始：12月的薪水 20 號發，那天是週日。 |
| Starts Fri 18 Dec: your December pay day, the 20th, is a Sunday. Change | 12月18日（週五）開始：12月發薪日 20 號是週日。修改 |
| Start on Fri 18 Dec | 12月18日開始 |
| When does this budget start? | 這期預算哪天開始？ |
| Your payday · Today · Paid early · runs to 23 Jan, 3 days longer · Another day · Pick a date | 發薪日 · 今天 · 提早發薪，到 1月23日，多 3 天 · 其他日期 · 選一天 |
| Home time zone · When your budget days start and end · UK time | 所在時區 · 預算每天從幾點開始算 · 英國時間 |
| Your budget days start and end in this time zone, even when you travel. | 就算出國，預算的每一天也照這個時區算。 |
| Search by city | 搜尋城市 |

**Next budget (Task 8)**
| English | zh-TW |
|---|---|
| Spending money for this budget | 這期可花用的錢 |
| £1,850.00 in categories · £2,410.06 for anything | 已分到類別 £1,850.00 · 自由花用 £2,410.06 |
| Where it comes from | 錢從哪裡來 |
| To savings · Emergency savings − £50.00 | 轉入儲蓄 · 緊急預備金 − £50.00 |
| £2,410.06 not in a category yet | 還有 £2,410.06 沒分到類別 |
| All of it is free to spend on anything. | 全部都可以自由花用。 |
| Add your income below and this fills in. | 在下面填入收入，這裡就會算好。 |
| Give some of it a job, like rent or groceries. Anything you don't plan stays free to spend. | 幫一部分的錢安排用途，像房租或買菜。沒安排的就是自由花用。 |

**Budget (Task 8)**
| English | zh-TW |
|---|---|
| £1,529.25 spent from your budget (tooltip) | 預算已花 £1,529.25 |
| Remove from budget · Delete category | 從預算移除 · 刪除類別 |
| {Grocery} removed from budget · Its £312.43 spent still counts | 已將「{Grocery}」從預算移除 · 已花的 £312.43 照樣計算 |
| Moved £12.40 to {Eating out} · From {Shopping} · both limits updated | 已轉 £12.40 到「{Eating out}」· 從「{Shopping}」轉出，兩邊的上限都已更新 |
| From {Emergency savings} · its limit updated (D1m, savings only: a fund has no limit; composed, Task 8c) | 從「{Emergency savings}」轉出，上限已更新 |
| From {Shopping}, {Grocery} · all 3 limits updated (D1m, two categories; composed, Task 8c) | 從「{Shopping}」、「{Grocery}」轉出，3 個上限都已更新 |
| Nothing left to move. The £84.20 comes off your next budget. | 沒有錢可以轉了，這 £84.20 會從下期預算扣。 |
| Still over · Comes off your next budget | 還超支 · 從下期預算扣 |
| Move £13.60 | 轉移 £13.60 |
| Not spent in categories · Freed by paused payments · Gym · Kept from an earlier budget | 類別裡沒花完 · 暫停扣款省下 · 健身房 · 前幾期留下的 |
| 1 category over · 2 categories over | 1 個類別超支 · 2 個類別超支 |
| Your plan · Over last budget · You chose to take it from this one | 原本的預算 · 上期超支 · 你選擇從這期扣 |
| £1,529.25 of £3,886.23 spent from your budget (D1t's tooltip, as the board has it) | 預算 £3,886.23 中已花 £1,529.25 |
| Over its limit by (D13o) | 超出上限 |
| of £65.70 left (D13o, part of it filled in) | 共剩 £65.70 |
| Your budget changed since, so this can't be undone. (D1m's Undo, refused) | 預算之後有變動，這次無法復原。 |
| A deleted fund (a To savings row whose fund was deleted) | 已刪除的基金 |
| Starts Thu 24 Dec: your December pay day, the 28th, is Boxing Day. (D8m, a bank holiday by its GOV.UK name) | 12月24日（週四）開始：12月發薪日 28 號是Boxing Day。 |
| Add a category (D8e) | 新增類別 |
| Where it came from (the review's source lines, read out) | 錢從哪裡來 |

**Saving, funds and Expenses (Tasks 10, 11, 12)**
| English | zh-TW |
|---|---|
| Where is it from? | 這筆錢從哪裡來？ |
| From this month's spending money · Left to spend goes down: £2,356.98 → £2,256.98 | 從這期可花用的錢 · 還能花會變少：£2,356.98 → £2,256.98 |
| Money I already had · A gift, a bonus, savings in the bank. Your budget stays as it is | 本來就有的錢 · 紅包、獎金或銀行裡的存款，預算不受影響 |
| Where does it go? | 這筆錢要去哪裡？ |
| Add to this month's spending money · Left to spend goes up | 加回這期可花用的錢 · 還能花會變多 |
| Just take it out · Spent outside Pocket or moved to your bank. Your budget stays as it is | 單純領出 · 在 Pocket 以外花掉或轉回銀行，預算不受影響 |
| Add money to Emergency savings · Add £100.00 | 存入緊急預備金 · 存入 £100.00 |
| Withdraw from Emergency savings · Withdraw £100.00 | 從緊急預備金領出 · 領出 £100.00 |
| £100.00 moved from this month's spending money to Emergency savings | 已從這期可花用的錢轉 £100.00 到緊急預備金 |
| This is your Netflix payment due Sun 20 Dec, so it won't be added again. · It's a different payment | 這筆就是 12月20日（週日）要扣的 Netflix，不會再重複記一次。· 這是另一筆 |
| Spent · From your budget · Counts in Left to spend · Its own money, on the trip page · Taken out of the fund · Total | 已花 · 從預算 · 算在還能花裡 · 旅程自己的錢，在旅程頁 · 從基金領出 · 合計 |
| Everything · includes trips and funds · Budget only · what Left to spend counts | 全部 · 含旅程和基金 · 只看預算 · 跟還能花一樣的算法 |
| Count spending from | 支出計算範圍 |
| £40.10 more · £38.30 less · Same · Not last time | 多 £40.10 · 少 £38.30 · 持平 · 上期沒有 |
| ✓ Paid · in Expenses | ✓ 已付 · 已記入支出 |
| This is already paid with an expense. (a trip cost, R134) | 這筆已付，已記入支出。 |
| Deleted · Waitrose £12.50 · Undo | 已刪除 · Waitrose £12.50 · 復原 |
| Moves money into your Emergency savings fund. Next, choose where it's from. · Puts money aside for your Japan trip. Next, choose where it's from. (C10, C10b, composed by Task 10b) | 把錢存進「Emergency savings」基金。接著選這筆錢從哪裡來。· 為Japan旅程存錢。接著選這筆錢從哪裡來。 |
| into Emergency savings · into your Japan trip · Set aside £50.00 (C10s, composed by Task 10b) | 存入「Emergency savings」 · 存給Japan旅程 · 存 £50.00 |
| That's more than the £40.00 left to spend (C10s past Left to spend, composed by Task 10b) | 超過還能花的 £40.00 |
| £361.10 more than last · £48.70 less than last · Same as last (B7e's ring, composed by Task 10b) | 比上期多 £361.10 · 比上期少 £48.70 · 跟上期持平 |
| Compared with 24 Oct – 23 Nov (B7e, composed by Task 10b) | 對照 10月24日 – 11月23日 |
| From Japan trip · £100 from savings · £40.00 from Japan trip · £60.00 from trips and savings (B7e line 2, composed by Task 10b) | 來自Japan旅程 · £100 來自儲蓄 · £40.00 來自Japan旅程 · £60.00 來自旅程和儲蓄 |
| From Emergency savings (FX4s and B7e, a fund's name; composed by Task 10b fix round 1) | 來自「Emergency savings」 |
| Spent: where it came from (FX4's ⓘ, read out) · 24 Nov – 23 Dec, by where the money came from. (FX4s, composed by Task 10b) | 已花：錢從哪裡來 · 11月24日 – 12月23日，依錢的來源。 |
| This isn't that payment any more. Tap It's a different payment to save it as its own. (C2n, refused, composed by Task 10b) | 這筆已經對不上那筆定期付款了。點「這是另一筆」就能單獨儲存。 |
| Saved on its own, not as that payment, so it may be added again. If it is, delete one of them. (C2n, the link refused and the expense couldn't be taken back out; composed by Task 10b fix round 1) | 已單獨儲存，沒有算成那筆定期付款，所以之後可能會再記一次。如果重複了，請刪掉其中一筆。 |
| Downloaded · pocket-data.zip · In your Downloads folder | 已下載 · pocket-data.zip · 在「下載」資料夾 |

**Trips: paid before, cash (R139–R141, 23 Dec)**
| English | zh-TW |
|---|---|
| Paid before the trip | 出發前已付 |
| 🇹🇼 Taiwan · from 4 Dec | 🇹🇼 台灣 · 12月4日 出發 |
| Search expenses | 搜尋支出 |
| Add a new expense | 新增支出 |
| Already in the app, before 4 Dec. Tick what was for this trip. | 12月4日前已記的支出。勾選這趟旅程的花費。 |
| Choose expenses to add | 選擇要加入的支出 |
| Add 2 to Taiwan · £1,101.00 | 加入 2 筆到台灣 · £1,101.00 |
| No expenses match “ferry” · Try another word, or add it as a new expense. | 找不到符合「ferry」的支出 · 換個關鍵字，或新增這筆支出。 |
| Nothing from before 4 Dec yet. | 12月4日前還沒有支出。 |
| 2 expenses added to Taiwan | 已加入 2 筆到台灣 |
| Add another from before the trip | 再加一筆出發前的支出 |
| + £1,101.00 paid before · £1,413.40 all in | + 出發前已付 £1,101.00 · 總共 £1,413.40 |
| NT$4,215 cash left | 現金還剩 NT$4,215 |
| This isn’t spending yet. Your Left to spend goes down when you log what you pay for in cash. | 這還不算支出。等你記下用現金付的花費，「還能花」才會減少。 |

## Checking the fit and the feel

Chinese is usually shorter than English, but one-line labels, buttons and chips can still overflow when a number is long. Each flow task runs its layout check in both languages (the check already tries £123,456.78 in English and Chinese). Task 13 adds zh-TW pairs to `boards:compare` for D1, D1i, D9, H4-2, H4-8, E6, A1b and A2, so a native speaker can read them in place.
