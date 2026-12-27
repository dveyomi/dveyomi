"use client";

import { useState, type ReactNode } from "react";
import {
  AddMenu,
  BannerCard,
  BottomNav,
  BottomSheet,
  Button,
  Chip,
  DatePickerSheet,
  DayHeader,
  ExpenseRow,
  IconButton,
  IconCircle,
  LeftoverLine,
  LeftoverRow,
  ListPickerSheet,
  ListRow,
  PickerGroup,
  PickerRow,
  ProgressBar,
  QuestionCard,
  ScreenHeader,
  Skeleton,
  SkeletonGroup,
  SplitBar,
  SplitSwatch,
  SummaryCard,
  TextInput,
  TripTag,
} from "@/components/ds";
import { useI18n } from "@/i18n/client";

/** One block of the DS3 / DS4 boards: a white card, its title, and the components on the canvas grey. */
function Block({ title, id, children }: { title: string; id: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3 rounded-lg bg-card p-4">
      <h3 id={id} className="text-heading font-semibold">
        {title}
      </h3>
      <div className="flex flex-col gap-2.5 rounded-md bg-bg p-4">{children}</div>
    </section>
  );
}

const TODAY = "2026-12-13";

const paidFrom = [
  { value: "spending", name: "Spending money", detail: "This budget · £2,356.98 left", icon: "wallet" as const, tint: "brand" as const },
  { value: "taiwan", name: "Taiwan trip", detail: "Trip pot · £1,617.60 left", icon: "plane" as const, tint: "sky" as const },
  { value: "japan", name: "Japan trip", detail: "Trip pot · £800.00 saved", icon: "plane" as const, tint: "sky" as const },
  { value: "emergency", name: "Emergency savings", detail: "Fund · £1,900.00", icon: "shield" as const, tint: 3 as const },
  { value: "investment", name: "Investment", detail: "Fund · £100.00", icon: "chart" as const, tint: 2 as const },
];

/** The design system set, part 2: DS3 cards, rows and feedback, DS4 navigation, PK1 and PK2. */
export function DsGallery2() {
  const { fmt } = useI18n();
  const [where, setWhere] = useState("next");
  const [tag, setTag] = useState<"trip" | "home">("trip");
  const [sheet, setSheet] = useState(false);
  const [dateOpen, setDateOpen] = useState(false);
  const [navPath, setNavPath] = useState("/budget");
  const [date, setDate] = useState(TODAY);
  const [listOpen, setListOpen] = useState(false);
  const [from, setFrom] = useState("spending");
  const [menu, setMenu] = useState(false);
  const [loadKey, setLoadKey] = useState(0);

  return (
    <div data-ds-gallery-2 className="flex w-full max-w-phone flex-col gap-4">
      <Block title="Summary card" id="ds-summary">
        <SummaryCard
          label="Left to spend"
          amountPence={235698}
          status={
            <Chip size="read" tone="positive">
              ✓ On track
            </Chip>
          }
          bar={{ spentPence: 152925, totalPence: 388623, elapsedShare: 0.66 }}
          line={
            <a href="/design#ds-summary" className="text-text">
              <b className="font-semibold">£189.86</b> a day · 11 days left
            </a>
          }
          bills={{ duePence: 12298, byDate: "2026-12-23", count: 5, href: "/design#ds-summary" }}
        />
      </Block>

      <Block title="Question card" id="ds-question">
        <QuestionCard
          label="Left over"
          amountPence={37383}
          context="You spent £3,512.40 of £3,886.23"
          question="Where should the rest go?"
          choices={[
            { id: "next", label: "Next budget", tag: "Default" },
            { id: "fund", label: "Emergency savings", tag: "Suggested" },
            { id: "split", label: "Split it" },
          ]}
          value={where}
          onChange={setWhere}
          primary={{ label: "Carry over £373.83", onClick: () => {} }}
          onDecideLater={() => {}}
        />
      </Block>

      <Block title="Leftover: after you choose" id="ds-leftover">
        <SummaryCard label="You spent" amountPence={351240} line={`of £3,886.23 · ${fmt.periodRange("2026-11-24", "2026-12-23")}`}>
          <LeftoverLine>£373.83 left over, carried into your next budget</LeftoverLine>
          <LeftoverRow amountPence={15820} label="left over" where="Moved to Emergency savings" />
        </SummaryCard>
        <BannerCard
          icon={<IconCircle icon="calendar" tone="brand" />}
          title="Last budget ended"
          detail="£373.83 left over"
          action={{ label: "Review", href: "/design#ds-leftover" }}
          pill={
            <Chip size="read" tone="warning">
              Action required
            </Chip>
          }
        />
      </Block>

      <Block title="List row" id="ds-list-row">
        <div className="rounded-lg bg-card px-4 shadow-card">
          <ListRow icon={<IconCircle icon="cart" tone={6} />} title="Grocery" detail="£360.00 of £400.00" amount="£40.00 left" amountTone="left" />
          <ListRow icon={<IconCircle icon="utensils" tone={5} />} title="Eating out & Socialising" detail="£182.00 of £160.00" amount="£22.00 over" amountTone="over" />
          <ListRow
            icon={<IconCircle icon="home" tone={1} />}
            title="Housing"
            amount="£0.00 left"
            detail="£950 paid on 1 Dec"
            bar={{ valuePercent: 100, size: "row", colour: 1 }}
            trailing={<IconButton icon="more" label="More for Housing" onClick={() => {}} />}
          />
        </div>
      </Block>

      <Block title="Expense row and day header" id="ds-expense-row">
        <div className="rounded-lg bg-card px-4 pb-2 shadow-card">
          <DayHeader date="2026-12-13" today={TODAY} totalPence={640} />
          <ExpenseRow expense={{ name: "Pret A Manger", categoryName: "Eating out & Socialising", amountPence: 640 }} icon="utensils" colour={5} paidWith="Card" />
          <DayHeader date="2026-12-12" today={TODAY} totalPence={2000} />
          <ExpenseRow expense={{ name: "Key ring game", categoryName: "Eating out & Socialising", amountPence: 196 }} icon="utensils" colour={5} paidWith="Cash NT$80" />
        </div>
      </Block>

      <Block title="Picker row and input" id="ds-picker">
        <PickerRow label="Date" value={fmt.dateLabel(date, TODAY)} onOpen={() => setDateOpen(true)} />
        <PickerRow icon="wallet" label="Paid from" value={paidFrom.find((o) => o.value === from)!.name} onOpen={() => setListOpen(true)} />
        <PickerGroup>
          <PickerRow look="joined" icon="calendar" label="Date" value={fmt.dateLabel(date, TODAY)} onOpen={() => setDateOpen(true)} />
          <PickerRow look="joined" icon="repeat" label="Repeat" value="Never" onOpen={() => {}} />
        </PickerGroup>
        <TextInput label="Amount" defaultValue="£120.00" inputMode="decimal" aside="32% of £373.83" />
        <TextInput label="Category name" placeholder="e.g. Rent" />
      </Block>

      <Block title="Trip / At home tag" id="ds-trip-tag">
        <div className="flex flex-wrap gap-2">
          <TripTag where="trip" flag="🇹🇼" foreignAmount="NT$35" />
          <TripTag where={tag} flag="🇹🇼" onToggle={() => setTag((t) => (t === "trip" ? "home" : "trip"))} />
          <TripTag where="home" />
        </div>
      </Block>

      <Block title="Progress bars" id="ds-progress">
        <ProgressBar valuePercent={62} size="summary" />
        <ProgressBar valuePercent={90} size="summary" tone="fast" />
        <ProgressBar valuePercent={100} size="summary" tone="over" />
        <ProgressBar valuePercent={38} beforePercent={45} size="row" colour={3} />
        <ProgressBar valuePercent={36} size="calendar" />
        <ProgressBar valuePercent={31} size="summary" guidePercent={50} />
        <ProgressBar valuePercent={33} size="summary" tone="over" guidePercent={30} />
      </Block>

      <Block title="Split bar" id="ds-split">
        <SplitBar firstPercent={72} />
        <div className="flex justify-between text-caption text-muted">
          <span className="inline-flex items-center gap-1.5"><SplitSwatch part={1} />Card £2,225.15</span>
          <span className="inline-flex items-center gap-1.5"><SplitSwatch part={2} />Cash £846.65</span>
        </div>
      </Block>

      <Block title="Skeleton loader" id="ds-skeleton">
        <Button size="card" variant="tonal" onClick={() => setLoadKey((k) => k + 1)}>
          Load again
        </Button>
        <SkeletonGroup key={loadKey}>
          <div className="flex flex-col gap-2.5 rounded-lg bg-card p-4 shadow-card">
            <span className="text-caption text-muted">Left to spend</span>
            <Skeleton shape="block" width="w-42" height="h-8.5" />
            <Skeleton shape="block" height="h-bar" radius="pill" />
            <Skeleton shape="line" width="w-1/2" height="h-3" />
          </div>
          <div className="mt-4 rounded-lg bg-card px-4 shadow-card">
            {[0, 1].map((i) => (
              <div key={i} className="flex h-row items-center gap-3 border-b border-border last:border-b-0">
                <Skeleton shape="circle" height="size-icon-circle" />
                <div className="flex flex-1 flex-col gap-1.5">
                  <Skeleton shape="line" width="w-1/2" height="h-3.5" />
                  <Skeleton shape="line" width="w-1/3" height="h-3" />
                </div>
                <Skeleton shape="line" width="w-16" height="h-3.5" />
              </div>
            ))}
          </div>
        </SkeletonGroup>
      </Block>

      <Block title="Bottom nav and + button" id="ds-nav">
        {/* The tabs switch here in place (no navigation), so the pill slide and the pop can be seen. */}
        <div
          data-gallery-nav
          onClickCapture={(e) => {
            const link = (e.target as Element).closest("a");
            if (!link) return;
            e.preventDefault();
            setNavPath(new URL(link.href).pathname);
          }}
        >
          <BottomNav inline path={navPath} />
        </div>
      </Block>

      <Block title="Screen headers" id="ds-headers">
        <ScreenHeader kind="tab" title="Budget" action={<Chip size="read" tone="positive">✓ On track</Chip>} />
        <ScreenHeader kind="back" title="Budget review" subtitle={fmt.periodRange("2026-11-24", "2026-12-23")} backHref="/design#ds-headers" />
        <ScreenHeader kind="trip" title="🇹🇼 Taiwan" backHref="/design#ds-headers" action={<IconButton icon="more" label="Trip options" onClick={() => {}} />} />
        <ScreenHeader kind="close" title="Add expense" onClose={() => {}} />
      </Block>

      <Block title="Bottom sheet and pickers" id="ds-sheet">
        <div className="flex flex-wrap gap-2">
          <Button size="card" variant="tonal" onClick={() => setSheet(true)}>
            Bottom sheet
          </Button>
          <Button size="card" variant="tonal" onClick={() => setDateOpen(true)}>
            Date picker (PK1)
          </Button>
          <Button size="card" variant="tonal" onClick={() => setListOpen(true)}>
            List picker (PK2)
          </Button>
          <Button size="card" variant="tonal" onClick={() => setMenu(true)}>
            + menu (C1)
          </Button>
        </div>
      </Block>

      <BottomSheet title="Check this one" open={sheet} onClose={() => setSheet(false)} dismiss="done">
        <p className="text-caption text-muted">Content, then Remove / Done</p>
      </BottomSheet>
      <DatePickerSheet title="Date" open={dateOpen} onClose={() => setDateOpen(false)} today={TODAY} value={date} onChange={setDate} />
      <ListPickerSheet
        title="Paid from"
        subtitle="Where the money comes out of. Picks the trip on trip dates."
        open={listOpen}
        onClose={() => setListOpen(false)}
        options={paidFrom}
        value={from}
        onChange={setFrom}
      />
      <AddMenu open={menu} onClose={() => setMenu(false)} />
    </div>
  );
}
