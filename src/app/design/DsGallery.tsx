"use client";

import { useState, type ReactNode } from "react";
import {
  Button,
  CategoryPill,
  Checkbox,
  Chip,
  Fab,
  IconButton,
  Radio,
  SegmentedControl,
  SelectPill,
  Switch,
  Tip,
  Toast,
  Tooltip,
} from "@/components/ds";

/** One block of the DS2 / DS3 boards: a white card, its title, and the components on the canvas grey. */
function Block({
  title,
  id,
  children,
}: {
  title: string;
  id: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className="flex flex-col gap-3 rounded-lg bg-card p-4"
    >
      <h3 id={id} className="text-heading font-semibold">
        {title}
      </h3>
      <div className="flex flex-col gap-2.5 rounded-md bg-bg p-4">
        {children}
      </div>
    </section>
  );
}

const pills = [
  { name: "Grocery", icon: "cart" },
  { name: "Eating out & Socialising", icon: "utensils" },
  { name: "Transport", icon: "bus" },
  { name: "Shopping", icon: "bag" },
] as const;

/** The design system set (src/components/ds), laid out like the DS2 board and DS3's tips, toast and tooltip. */
/** TS2's three toasts, shown from the gallery's buttons. */
const TOASTS = [
  { label: "No action", message: "We’ll email your data to you", undo: false },
  { label: "With Undo", message: "Moved £12.40 to Eating out", undo: true },
  { label: "Two lines", message: "6 expenses saved · £94.84", subline: "They’re in Recent, dated Sat 12 Dec", undo: true },
];

export function DsGallery() {
  const [view, setView] = useState<"spending" | "saving" | "debts">("spending");
  const [split, setSplit] = useState<"amount" | "percentage">("amount");
  const [paid, setPaid] = useState<"card" | "cash">("card");
  const [pill, setPill] = useState<string>("Eating out & Socialising");
  const [on, setOn] = useState(true);
  const [off, setOff] = useState(false);
  const [where, setWhere] = useState("next");
  const [tickA, setTickA] = useState(true);
  const [tickB, setTickB] = useState(false);
  const [tooltip, setTooltip] = useState(true);
  const [undone, setUndone] = useState(0);
  const [toast, setToast] = useState<{ i: number; n: number } | null>({ i: 2, n: 0 });

  return (
    <div data-ds-gallery className="flex w-full max-w-phone flex-col gap-4">
      <Block title="Buttons" id="ds-buttons">
        <Button size="bottom" variant="primary">
          Carry over £373.83
        </Button>
        <div className="flex gap-2.5">
          <Button size="bottom" variant="tonal" className="flex-1">
            Add another
          </Button>
          <Button size="bottom" variant="primary" className="flex-2">
            Save
          </Button>
        </div>
        <Button size="bottom" variant="text">
          Decide later
        </Button>
        <Button size="bottom" variant="primary" disabled>
          Save (disabled)
        </Button>
        <div className="flex justify-center">
          <Button size="card" variant="primary">
            Add expense · 48 in a card
          </Button>
        </div>
      </Block>

      <Block title="Segmented control" id="ds-segmented">
        <SegmentedControl
          label="Budget view"
          size="screen"
          value={view}
          onChange={setView}
          options={[
            { value: "spending", label: "Spending" },
            { value: "saving", label: "Saving" },
            { value: "debts", label: "Debts" },
          ]}
        />
        <SegmentedControl
          label="Split by"
          size="card"
          value={split}
          onChange={setSplit}
          options={[
            { value: "amount", label: "Amount" },
            { value: "percentage", label: "Percentage" },
          ]}
        />
        <SegmentedControl
          label="Paid with"
          size="inline"
          value={paid}
          onChange={setPaid}
          options={[
            { value: "card", label: "Card", icon: "credit-card" },
            { value: "cash", label: "Cash", icon: "wallet" },
          ]}
        />
        <SelectPill icon="wallet" label="Paid with" value="Cash · TWD" onOpen={() => {}} />
      </Block>

      <Block title="Icon buttons and the + button" id="ds-icon-buttons">
        <div className="flex items-center gap-4">
          <IconButton icon="back" label="Back" onClick={() => {}} />
          <IconButton icon="close" label="Close" onClick={() => {}} />
          <Fab label="Add expense" onClick={() => {}} />
        </div>
      </Block>

      <Block title="Category pills" id="ds-pills">
        <div className="flex flex-wrap gap-2">
          {pills.map((p) => (
            <CategoryPill
              key={p.name}
              {...p}
              selected={pill === p.name}
              onClick={() => setPill(p.name)}
            />
          ))}
          <CategoryPill
            name="More"
            icon="more"
            selected={false}
            onClick={() => {}}
          />
        </div>
      </Block>

      <Block title="Small chips" id="ds-chips">
        <div className="flex flex-wrap items-center gap-2">
          <Chip size="read" tone="brand">
            Now
          </Chip>
          <Chip size="read" tone="positive">
            +£100
          </Chip>
          <Chip size="read" tone="brand">
            Pays off a debt
          </Chip>
          <Chip size="read" tone="neutral">
            At home
          </Chip>
          <Chip size="read" tone="warning">
            Action required
          </Chip>
          <Chip size="tap" tone="brand" onClick={() => {}}>
            £122.98 in bills ›
          </Chip>
        </div>
      </Block>

      <Block title="Switch, radio and checkbox" id="ds-switches">
        <div className="flex items-center gap-5">
          <Switch label="On" checked={on} onChange={setOn} />
          <Switch label="Off" checked={off} onChange={setOff} />
          <Radio
            name="ds-where"
            value="next"
            label="Next budget"
            hideLabel
            checked={where === "next"}
            onChange={setWhere}
          />
          <Radio
            name="ds-where"
            value="fund"
            label="Emergency savings"
            hideLabel
            checked={where === "fund"}
            onChange={setWhere}
          />
          <Checkbox
            label="Pret A Manger"
            hideLabel
            checked={tickA}
            onChange={setTickA}
          />
          <Checkbox
            label="Key ring game"
            hideLabel
            checked={tickB}
            onChange={setTickB}
          />
        </div>
      </Block>

      <Block title="Action inside a tip" id="ds-tip-action">
        <Tip
          tone="amber"
          action={{ label: "Use £180", href: "/design#ds-tip-action" }}
        >
          Eating out went £22 over. Plan £180 next time?
        </Tip>
      </Block>

      <Block title="Tips and toasts" id="ds-tips">
        <Tip
          tone="amber"
          action={{ label: "Use £180", href: "/design#ds-tips" }}
        >
          Eating out went £22 over. Plan £180 next time?
        </Tip>
        <Tip tone="info">
          Your next budget gets £4,260.06 to spend from 24 Dec.
        </Tip>
        <Tip tone="danger" action={{ label: "Move money", onClick: () => {} }}>
          Grocery is £12.40 over.
        </Tip>
        {/* The one toast (TS2, TS3): each button shows one, as the app does; a new one replaces the last. */}
        <div className="flex flex-wrap gap-2">
          {TOASTS.map((t, i) => (
            <Button key={t.label} size="card" variant="tonal" onClick={() => setToast({ i, n: (toast?.n ?? 0) + 1 })}>
              {t.label}
            </Button>
          ))}
        </div>
        {toast ? (
          <Toast
            key={toast.n}
            position="inline"
            message={TOASTS[toast.i].message}
            subline={TOASTS[toast.i].subline}
            onUndo={TOASTS[toast.i].undo ? () => setUndone((n) => n + 1) : undefined}
            onClose={() => setToast((now) => (now?.n === toast.n ? null : now))}
          />
        ) : null}
        {undone > 0 ? (
          <p className="text-caption text-muted">Undo pressed {undone}×</p>
        ) : null}
      </Block>

      <Block title="Tooltip" id="ds-tooltip">
        <div className="pb-11">
          <div className="relative">
            <button
              type="button"
              aria-label="Spent so far"
              aria-expanded={tooltip}
              onClick={() => setTooltip((o) => !o)}
              className="block h-bar w-full overflow-hidden rounded-pill bg-track"
            >
              <span className="block h-full w-9/25 rounded-pill bg-linear-to-r from-bar-from to-bar-to" />
            </button>
            <Tooltip
              open={tooltip}
              onClose={() => setTooltip(false)}
              anchorPercent={36}
              text={
                <>
                  <b className="font-semibold">£1,529.25</b> spent of £3,886.23
                </>
              }
            />
          </div>
        </div>
      </Block>
    </div>
  );
}
