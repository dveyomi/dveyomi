"use client";

import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { useMemo, useState, useSyncExternalStore, useTransition } from "react";
import {
  BottomSheet,
  Button,
  buttonClasses,
  CategoryPill,
  Checkbox,
  DatePickerSheet,
  FormError,
  Icon,
  ListCard,
  ListPickerSheet,
  ListRow,
  MarkCircle,
  PickerRow,
  ScreenHeader,
  SegmentedControl,
  StepHeading,
  StepProgress,
  TextInput,
  Tip,
  type CircleTone,
  type IconName,
} from "@/components/ds";
import { PayChoices } from "@/components/PayChoices";
import { suggestIcon } from "@/components/categoryIcon";
import { useI18n } from "@/i18n/client";
import { amountToInputText, parseAmount, periodContaining, type BankHoliday, type IsoDate, type PaySettings } from "@/lib/calc";
import { CURRENCIES, CURRENCY_CODES, type CurrencyCode } from "@/lib/locale";
import {
  clearSetupDraft,
  readSetupDraft,
  SETUP_DRAFT_EVENT,
  SETUP_DRAFT_KEY,
  setupDraftJson,
  storeRaw,
  type SetupDraft,
  type SetupKind,
} from "@/lib/setupDraft";
import { finishSetup } from "./actions";

type Kind = SetupKind;
type DefaultName = "Grocery" | "Eating out & Socialising" | "Transport" | "Housing" | "Shopping" | "Subscription" | "Health and fitness" | "Gifts";

/** A3's list as drawn: the seven from R15 ticked, Gifts not, each with its board icon and colour. */
const DEFAULTS: { name: DefaultName; kind: Kind; icon: IconName; tone: CircleTone; on: boolean }[] = [
  { name: "Grocery", kind: "need", icon: "cart", tone: 6, on: true },
  { name: "Eating out & Socialising", kind: "want", icon: "utensils", tone: 5, on: true },
  { name: "Transport", kind: "need", icon: "bus", tone: 1, on: true },
  { name: "Housing", kind: "need", icon: "home", tone: "brand", on: true },
  { name: "Shopping", kind: "want", icon: "bag", tone: 4, on: true },
  { name: "Subscription", kind: "need", icon: "repeat", tone: 2, on: true },
  { name: "Health and fitness", kind: "want", icon: "dumbbell", tone: 7, on: true },
  { name: "Gifts", kind: "want", icon: "gift", tone: 3, on: false },
];
const OWN_TONES: CircleTone[] = [8, 1, 2, 3, 4, 5, 6, 7];
const DEFAULT_FUND_PENCE = 40000;

type Draft = SetupDraft;

// The draft lives in localStorage and is read through useSyncExternalStore, so the server's first
// render (no draft) and the browser's (a saved one) never disagree while hydrating.
function subscribeDraft(onChange: () => void) {
  window.addEventListener(SETUP_DRAFT_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(SETUP_DRAFT_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}
function draftSnapshot(): string | null {
  try {
    return localStorage.getItem(SETUP_DRAFT_KEY);
  } catch {
    return null;
  }
}

type Props = {
  today: IsoDate;
  /** How the profile is paid now (the default: the 24th… or what was saved), with its rule and region. */
  pay: PaySettings;
  holidays: readonly BankHoliday[];
  /** The phone region's currency, or the one already chosen (R116, R118). */
  currency: CurrencyCode;
  /** Opened from Budget or Expenses after "Set up later" (A7): step 1 at once, with ✕. */
  later: boolean;
  /** Whose answers these are: a draft left by anyone else on this browser is ignored. */
  userId: string;
};

/** A · Getting started: A1b's intro, then A2 (A7) when you're paid, A3 categories and A3b a savings fund. */
export function Setup({ today, pay: profilePay, holidays, currency: startCurrency, later, userId }: Props) {
  const { m, fmt } = useI18n();
  const s = m.setup;
  const raw = useSyncExternalStore(subscribeDraft, draftSnapshot, () => null);
  // Without localStorage (private browsing) the answers are kept here for this visit only.
  const [memory, setMemory] = useState<string | null>(null);
  const draft = useMemo<Draft>(() => {
    const fresh: Draft = {
      step: later ? 1 : 0,
      pay: { schedule: profilePay.schedule, startDay: profilePay.startDay, anchor: profilePay.anchor },
      currency: startCurrency,
      incomeText: "",
      ticked: DEFAULTS.filter((d) => d.on).map((d) => d.name),
      own: [],
      idea: 0,
      fundName: s.fundIdeas[0],
      fundText: null,
    };
    const saved = readSetupDraft(raw ?? memory, userId);
    return saved ? { ...fresh, ...saved, step: Math.max(saved.step ?? 0, later ? 1 : 0) as Draft["step"] } : fresh;
  }, [raw, memory, later, profilePay, startCurrency, s.fundIdeas, userId]);
  // Focus follows a step change (not the first screen), so the new step's question is announced.
  const [stepped, setStepped] = useState(false);
  const [sheet, setSheet] = useState<"pay" | "date" | "currency" | "own" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const set = (patch: Partial<Draft>) => {
    // While saving, the answers are already cleared from storage: nothing may write them back.
    if (pending) return;
    setError(null);
    if (patch.step !== undefined && patch.step !== draft.step) setStepped(true);
    const next = setupDraftJson({ ...draft, ...patch }, userId);
    setMemory(next);
    storeRaw(next); // in private browsing it stays in memory instead
  };
  const pay: PaySettings = { ...profilePay, ...draft.pay };
  const currency = draft.currency;
  const fundText = draft.fundText ?? amountToInputText(DEFAULT_FUND_PENCE, currency);
  const period = periodContaining(today, pay, holidays);
  const nextPayday = period.start === today ? today : period.nextStart;
  const income = parseAmount(draft.incomeText, currency);
  const categories = [
    ...DEFAULTS.map((d) => ({ name: s.defaults[d.name], kind: d.kind, icon: d.icon, tone: d.tone, key: d.name })),
    ...draft.own.map((o, i) => ({ name: o.name, kind: o.kind, icon: suggestIcon(o.name) ?? (o.kind === "need" ? "home" : "wallet"), tone: OWN_TONES[i % OWN_TONES.length], key: `own:${o.name}` })),
  ];

  const payValue =
    pay.schedule === "monthly_date"
      ? s.payValue.monthly_date(m.prefs.payValue.monthly_date(pay.startDay))
      : pay.schedule === "last_working_day"
        ? s.payValue.last_working_day
        : s.payValue.every_4_weeks(fmt.shortDate(pay.anchor ?? nextPayday));

  function pickNextPayday(d: IsoDate) {
    const day = Number(d.slice(8, 10));
    if (pay.schedule === "every_4_weeks") set({ pay: { ...draft.pay, anchor: d } });
    else set({ pay: { schedule: "monthly_date", startDay: day, anchor: null } });
  }

  function save(withFund: boolean) {
    const fundPence = parseAmount(fundText, currency);
    const input = {
      pay: { schedule: pay.schedule, startDay: pay.startDay, anchor: pay.schedule === "every_4_weeks" ? (pay.anchor ?? nextPayday) : null },
      currency,
      incomePence: income ?? Number.NaN,
      categories: categories.filter((c) => draft.ticked.includes(c.key)).map((c) => ({ name: c.name, kind: c.kind })),
      fund: withFund ? { name: draft.fundName, amountPence: fundPence ?? Number.NaN } : null,
    };
    // Forget the answers before saving: the action ends in a redirect, which rejects its promise
    // here, so nothing after it runs. This screen keeps showing them from memory while it saves.
    const answers = setupDraftJson(draft, userId);
    setMemory(answers);
    clearSetupDraft({ quiet: true });
    start(async () => {
      setError(null);
      try {
        const res = await finishSetup(input, later);
        if (res && "error" in res) {
          storeRaw(answers); // refused: put them back for another try
          setError(res.error);
        }
      } catch (e) {
        // Next's redirect (setup is saved) is Next's to handle; anything else (offline, a server
        // error) didn't save, so the answers go back and the screen says so.
        unstable_rethrow(e);
        storeRaw(answers);
        setError(s.saveFailed);
      }
    });
  }

  if (draft.step === 0) {
    // A1b
    return (
      <div className="flex min-h-dvh flex-col gap-4 px-4 pt-16 pb-5">
        <StepHeading title={s.title} body={s.intro} focus={stepped} />
        <ListCard startsWith="row">
          {s.steps.map((step, i) => (
            <ListRow key={step.title} icon={<MarkCircle>{i + 1}</MarkCircle>} title={step.title} detail={step.detail} wrapDetail />
          ))}
        </ListCard>
        <p className="text-center text-caption leading-step text-muted">{s.stopAnyTime}</p>
        <div className="mt-auto flex flex-col gap-1">
          <Button size="bottom" variant="primary" onClick={() => set({ step: 1 })}>
            {s.start}
          </Button>
          <Link href="/expenses" className={buttonClasses("bottom", "text")}>
            {s.later}
          </Link>
        </div>
      </div>
    );
  }

  const header = (
    <ScreenHeader
      kind={later && draft.step === 1 ? "close" : "back"}
      title={later ? s.title : s.header}
      subtitle={s.step(draft.step)}
      onBack={() => set({ step: (draft.step - 1) as Draft["step"] })}
      onClose={later ? () => history.back() : undefined}
      leftDisabled={pending}
    />
  );

  return (
    <div className="flex min-h-dvh flex-col px-4 pt-4 pb-5">
      {header}
      <div className="mt-3 flex flex-1 flex-col gap-4 pb-6">
        <StepProgress step={draft.step} of={3} label={s.step(draft.step)} />
        {draft.step === 1 ? (
          <>
            <StepHeading title={s.payQuestion} body={s.payBody} focus={stepped} />
            <PickerRow look="select" label={s.payday} value={payValue} onOpen={() => setSheet("pay")} />
            <PickerRow wideLabel icon="calendar" label={s.nextPayday} value={fmt.shortDate(pay.schedule === "every_4_weeks" ? (pay.anchor ?? nextPayday) : nextPayday)} onOpen={() => setSheet("date")} />
            <PickerRow wideLabel icon="coins" label={m.prefs.homeCurrency} value={`${CURRENCIES[currency].symbol} ${m.prefs.currencyName[currency]}`} onOpen={() => setSheet("currency")} />
            <TextInput
              size="tall"
              label={s.income}
              prefix={CURRENCIES[currency].symbol}
              inputMode="decimal"
              value={draft.incomeText}
              onChange={(e) => set({ incomeText: e.target.value })}
              error={error ?? undefined}
            />
            <Tip tone="info" icon="question">
              {s.weekendTip}
            </Tip>
          </>
        ) : draft.step === 2 ? (
          <>
            <StepHeading title={s.pickTitle} body={s.pickBody} focus={stepped} />
            <ListCard startsWith="row">
              {categories.map((c) => (
                <Checkbox
                  key={c.key}
                  look="row"
                  icon={c.icon}
                  tone={c.tone}
                  label={c.name}
                  checked={draft.ticked.includes(c.key)}
                  onChange={(on) => set({ ticked: on ? [...draft.ticked, c.key] : draft.ticked.filter((k) => k !== c.key) })}
                />
              ))}
            </ListCard>
            <Button size="card" variant="text" className="-ml-4 gap-1.5 self-start" onClick={() => setSheet("own")}>
              <Icon name="plus" size="sm" />
              {s.addOwn}
            </Button>
            <p className="text-center text-caption text-muted">{s.choicesSaved}</p>
            <FormError>{error}</FormError>
          </>
        ) : (
          <>
            <StepHeading title={s.fundTitle} body={s.fundBody} focus={stepped} />
            <FundIdeas label={s.fundIdeasLabel} ideas={s.fundIdeas} value={draft.idea} onChange={(i) => set({ idea: i, fundName: s.fundIdeas[i] })} />
            <TextInput size="tall" label={s.fundName} value={draft.fundName} onChange={(e) => set({ fundName: e.target.value, idea: s.fundIdeas.indexOf(e.target.value) >= 0 ? s.fundIdeas.indexOf(e.target.value) : null })} />
            <TextInput size="tall" label={s.setAside} prefix={CURRENCIES[currency].symbol} inputMode="decimal" value={fundText} onChange={(e) => set({ fundText: e.target.value })} />
            <p className="text-caption text-muted">{s.fundNote}</p>
            <FormError>{error}</FormError>
          </>
        )}
      </div>
      {draft.step === 3 ? (
        <div className="flex flex-col gap-2.5 pb-2">
          <Button size="bottom" variant="primary" disabled={pending} onClick={() => save(true)}>
            {s.startBudgeting}
          </Button>
          <Button size="bottom" variant="text" disabled={pending} onClick={() => save(false)}>
            {s.skip}
          </Button>
        </div>
      ) : (
        <Button
          size="bottom"
          variant="primary"
          onClick={() => {
            if (draft.step === 1 && (income === null || income <= 0)) return setError(s.incomeNeeded);
            if (draft.step === 2 && draft.ticked.length === 0) return setError(s.pickOne);
            set({ step: (draft.step + 1) as Draft["step"] });
          }}
        >
          {m.common.continue}
        </Button>
      )}

      <BottomSheet title={m.prefs.howPaid} open={sheet === "pay"} onClose={() => setSheet(null)} dismiss="none">
        <div className="flex flex-col gap-3">
          <PayChoices pay={pay} onChange={(p) => set({ pay: { schedule: p.schedule, startDay: p.startDay, anchor: p.anchor } })} today={today} holidays={holidays} hideLabel />
          <Button size="bottom" variant="primary" onClick={() => setSheet(null)}>
            {m.common.done}
          </Button>
        </div>
      </BottomSheet>
      {sheet === "date" ? (
        <DatePickerSheet title={s.nextPayday} open onClose={() => setSheet(null)} today={today} min={today} value={pay.schedule === "every_4_weeks" ? (pay.anchor ?? nextPayday) : nextPayday} onChange={pickNextPayday} />
      ) : null}
      <ListPickerSheet<CurrencyCode>
        title={m.prefs.homeCurrency}
        subtitle={m.prefs.homeCurrencySub}
        open={sheet === "currency"}
        onClose={() => setSheet(null)}
        value={currency}
        onChange={(c) => set({ currency: c })}
        options={CURRENCY_CODES.map((c) => ({ value: c, name: m.prefs.currencyName[c], detail: c, mark: CURRENCIES[c].symbol }))}
      />
      {sheet === "own" ? (
        <AddOwnSheet
          onClose={() => setSheet(null)}
          taken={categories.map((c) => c.name)}
          onAdd={(name, kind) => {
            set({ own: [...draft.own, { name, kind }], ticked: [...draft.ticked, `own:${name}`] });
            setSheet(null);
          }}
        />
      ) : null}
    </div>
  );
}

/** A3b's ideas: pills 8 apart, wrapping; the picked one brand tint with a brand edge. */
function FundIdeas({ label, ideas, value, onChange }: { label: string; ideas: readonly string[]; value: number | null; onChange: (i: number) => void }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {ideas.map((idea, i) => (
        <CategoryPill key={idea} name={idea} colour="brand" selected={value === i} onClick={() => onChange(i)} />
      ))}
    </div>
  );
}

/** "Add your own" (A3): a name and whether it's a need or a want. */
function AddOwnSheet({ onClose, onAdd, taken }: { onClose: () => void; onAdd: (name: string, kind: Kind) => void; taken: string[] }) {
  const { m } = useI18n();
  const s = m.setup;
  const [name, setName] = useState("");
  const [kind, setKind] = useState<Kind>("want");
  const [error, setError] = useState<string | null>(null);
  return (
    <BottomSheet title={s.addOwnTitle} open onClose={onClose} dismiss="cancel">
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          const trimmed = name.trim();
          if (!trimmed) return setError(m.allocation.nameRequired);
          if (taken.some((t) => t.toLowerCase() === trimmed.toLowerCase())) return setError(s.nameTaken(trimmed));
          onAdd(trimmed, kind);
        }}
      >
        <TextInput size="tall" label={s.categoryName} value={name} maxLength={50} onChange={(e) => setName(e.target.value)} error={error ?? undefined} />
        <SegmentedControl<Kind> size="card" label={s.kind} value={kind} onChange={setKind} options={[{ value: "need", label: s.kinds.need }, { value: "want", label: s.kinds.want }]} />
        <Button type="submit" size="bottom" variant="primary">
          {s.add}
        </Button>
      </form>
    </BottomSheet>
  );
}
