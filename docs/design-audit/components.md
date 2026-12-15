# Component audit (14 Dec)

What each component becomes once the screens match their boards. **New**: built for the boards and
kept. **Update**: kept, but changed to match the boards. **Replace**: a board shows a different
pattern; build the new one and delete this. **Scrap**: not used by any chosen board.

## Shared pieces (`src/components/ui`)
| Component | Status | Why |
|---|---|---|
| ScreenHeader | Update | Boards use a centred title with a round back button and a round ⋯ or + on the right on every detail screen. |
| SegmentedTabs | Keep | Matches the boards' tabs; Budget must put it at the very top. |
| Toggle | Update | Off state is a light grey track with a white knob on the boards (built: dark track). |
| PopoverMenu | New use | Boards open ⋯ menus as a small popover by the button (funds, debts); BottomSheet menus with a title go. |
| BottomSheet | Keep | Used for date ranges, flags, costs, the trip ⋯ sheet. |
| FormRows | Update | Boards put Target / By / Left to pay / Monthly payment as tappable rows in one card, replacing big grey money fields. |
| AmountInput | Update | Big grey £ fields on fund/debt/trip forms are replaced by a row that opens the number pad. |
| TextField | Update | Boards show a small label above (Name); raw browser date inputs go. |
| ChoiceChip / Chip | Update | Chosen category chip tinted in the category's colour; "Paid from" as two chips. |
| ProgressBar | Update | Uses the fund's or debt's own colour. |
| Notice | Update | Tip lines ("About £50 a month gets you there…") as the boards' tinted box. |
| Badge, StatusBadge, PaceBar, Donut, ListRow, EmptyState, Button, IconButton, Card, Money | Keep | Match the boards. |
| PeriodPicker | Update | Calendar opens on the budget period, not the calendar month. |
| Select | Scrap where a board uses a row + sheet (currency on Take out cash). |

## Screens and parts (`src/components`)
| Component | Status | Why |
|---|---|---|
| BudgetTabs, BudgetOverview, BudgetSummaryCard | Replace | Tabs at the very top; each tab has its own header card (Left to spend / Saved in your funds / Left to pay). |
| SavingTab, FundScreen, FundForm, FundForms, FundHistory | Update | One "Your funds" list with each fund's icon; fund screen layout per 13c; form per 13e. |
| DebtsTab, DebtScreen, DebtForm, debtParts, WhichDebt | Update | Per 14–14e; Log a payment pre-fills from the debt. |
| ExpenseForm, AddEntryTabs, CategoryChips, SavedNotice, RepeatFields | Update | The Add form shows only the board's fields (Date, Note, Repeat); Paid with / Trip / Fund / Account move behind "More" or off; trip mode shows the cash currency. |
| Calendar, ExpensesOverview, ExpensesPeriodPicker, DayExpenses, DueDay, DueRow, ComingUp | Update | Coming up above Recent; days tappable as buttons; no ✈ mark on every day; "left to pay" pill. |
| RecurringScreen, RecurringList, RecurringSuggestions | Update | + in the header; grouped cards with totals; repeat icons; debt chip. |
| TripList, TripsActions, TripSummary, TripEditor | Replace | PR #25 replaces them (TripsOverview, TripSummaryTab, TripExpensesTab, TripTabs, TripMenu). |
| TripForm, TripPlanParts, TripPlanCard, TripStops | Update | One Dates row with a range sheet; flag inside the Name row; stops on New trip; Add a cost sheet. |
| TripBanner | Update | White card: "Taiwan · day 10 of 43" and money left / a day. |
| WithdrawalForm, CashPots, LeftoverCashSheet | Update | Take out cash per 3j. |
| FundToTrip, FundTripPrompt, AbroadPrompt, TripPrompt | Update | Small layout fixes (2e, 1e, 1f). |
| VoiceEntry, ImportWizard, RecentImports, OverspendReview, LeftoverPrompt, AllocationEditor, AllocationRow, CategoryForm, CategoryDetail, CategoryMenu, CategoryLooks, LookPickers, Analytics, AllExpenses, TransactionList, ThemeChooser, MoveSavingsSheet, SafeToSpendInfo, UnassignedNudge, EditRecurringPrompt | Outside the 12 rows | Checked in the later pass (Spending, Expenses, Add, Settings). |
| Nav, PageMemory, TimezoneSync | Keep | Nav must hide on every form screen (it shows on Turn into a trip). |
