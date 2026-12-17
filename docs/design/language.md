# Pocket: language and copy (15 Dec 2026)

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

## Checking the fit and the feel

Chinese is usually shorter than English, but one-line labels, buttons and chips can still overflow when a number is long. Each flow task runs its layout check in both languages (the check already tries £123,456.78 in English and Chinese). Task 13 adds zh-TW pairs to `boards:compare` for D1, D1i, D9, H4-2, H4-8, E6, A1b and A2, so a native speaker can read them in place.
