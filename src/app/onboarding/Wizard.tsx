"use client";

import { useI18n } from "@/i18n/client";
import { useEffect, useRef, useState, useTransition } from "react";
import { Button, Card, Icon, IconButton, Money, ProgressBar } from "@/components/ui";
import { FormError } from "@/components/ds";
import { allocationTotals, type IsoDate } from "@/lib/calc";
import { checkBasics, checkCategories, checkSavings, validateOnboarding } from "@/lib/data/onboarding";
import type { CurrencyCode, Locale } from "@/lib/locale";
import type { PayContext } from "@/lib/data/payday";
import { saveCurrency, saveLanguage, type SaveResult } from "@/app/(app)/settings/settingsActions";
import { completeOnboardingAction } from "./actions";
import { livePence, toInput, type CategoryDraft, type Draft, type FundDraft } from "./draft";
import { Income } from "./Income";
import { Live } from "./Live";
import { Savings } from "./Savings";
import { Spending } from "./Spending";
import { Welcome } from "./Welcome";

/** Four steps: the basics, spending budget, savings, you're live. */
const STEP_COUNT = 4;

/**
 * The onboarding flow: a welcome screen for the language and currency (each
 * saved as soon as it is chosen, so the screens switch at once), then the
 * steps. Answers live here, client-side, until the last step's confirm sends
 * them to the server in one go.
 */
export function OnboardingWizard({ today, payContext }: { today: IsoDate; payContext: PayContext }) {
  const i18n = useI18n();
  const o = i18n.m.onboarding;
  const [welcomed, setWelcomed] = useState(false);
  const [language, setLanguage] = useState<Locale>(i18n.locale);
  const [currency, setCurrency] = useState<CurrencyCode>(i18n.currency);
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<Draft>({
    startDay: 1,
    incomeText: "",
    savingsText: "",
    categories: [],
    funds: [],
  });
  const [tab, setTab] = useState<CategoryDraft["kind"]>("need");
  const [incomeError, setIncomeError] = useState<string | null>(null);
  const [savingsError, setSavingsError] = useState<string | null>(null);
  const [stepError, setStepError] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();
  const nextId = useRef(1);

  // Announce each new step by moving focus to its heading (not on first load).
  const moved = useRef(false);
  useEffect(() => {
    if (moved.current) document.getElementById("step-heading")?.focus();
    moved.current = true;
  }, [step, welcomed]);

  // Nothing is saved until the last step, so warn before leaving with answers typed.
  const started = draft.incomeText !== "" || draft.categories.length > 0;
  useEffect(() => {
    if (!started) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [started]);

  /** Saves a language or currency choice; a failure is shown but never blocks setup. */
  async function savePref(save: () => Promise<SaveResult>) {
    const result = await save();
    if ("error" in result) setStepError(result.error);
  }
  function chooseLanguage(next: Locale) {
    setStepError(null);
    setLanguage(next);
    void savePref(() => saveLanguage(next));
  }
  function chooseCurrency(next: CurrencyCode) {
    setStepError(null);
    setCurrency(next);
    void savePref(() => saveCurrency(next));
  }
  // Saves both again: a device can remember another language than a new account has.
  function start() {
    setStepError(null);
    setWelcomed(true);
    void savePref(() => saveLanguage(language));
    void savePref(() => saveCurrency(currency));
  }

  const update = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));
  const go = (to: number) => {
    setStepError(null);
    setStep(to);
  };

  const incomePence = livePence(draft.incomeText, i18n.currency);
  const savingsPence = livePence(draft.savingsText, i18n.currency);
  const totals = allocationTotals(
    incomePence,
    savingsPence,
    draft.categories.map((c) => ({ kind: c.kind, amountPence: livePence(c.amountText, i18n.currency) })),
  );
  const input = toInput(draft, i18n.currency);
  // The new budget's paydays: the profile's settings with the day picked here; bank holidays only in £ (R122).
  const pay = {
    pay: { ...payContext.pay, startDay: draft.startDay, region: currency === "GBP" ? payContext.pay.region : null },
    holidays: payContext.holidays,
    stored: payContext.stored,
  };

  // Each step runs the same check the server runs on the whole input.
  function next() {
    setStepError(null);
    setIncomeError(null);
    setSavingsError(null);
    const check =
      step === 0
        ? checkBasics(input.incomePence, input.startDay, i18n)
        : step === 1
          ? checkCategories(input.categories, i18n)
          : checkSavings(input.incomePence, input.savingsPence, input.funds, i18n);
    if (!check.ok) {
      if (check.field === "income") return setIncomeError(check.error);
      if (check.field === "savings") return setSavingsError(check.error);
      return setStepError(check.error);
    }
    go(step + 1);
  }

  function confirm() {
    const checked = validateOnboarding(input, i18n);
    if (!checked.ok) return setStepError(checked.error);
    startSaving(async () => {
      const result = await completeOnboardingAction(checked.input);
      if (result?.error) setStepError(result.error);
    });
  }

  const last = step === STEP_COUNT - 1;

  return (
    <div className="flex flex-1 flex-col md:flex-row">
      {welcomed ? (
        <aside className="hidden md:sticky md:top-0 md:flex md:h-dvh md:w-80 md:shrink-0 md:flex-col md:gap-8 md:overflow-y-auto md:border-r md:border-border md:bg-card md:px-6 md:py-8 lg:w-96 lg:px-8">
          <p className="text-body font-semibold text-text">{o.setUp}</p>
          <ol className="flex flex-col gap-1">
            {o.steps.map((label, i) => (
              <li
                key={label}
                aria-current={i === step ? "step" : undefined}
                className={`flex min-h-11 items-center gap-3 rounded-sm px-3 text-body ${i === step ? "bg-card-raised font-semibold text-text" : "text-muted"}`}
              >
                <span
                  className={`flex size-7 shrink-0 items-center justify-center rounded-pill text-caption font-semibold ${i < step ? "bg-accent text-accent-ink" : "border border-border-strong"}`}
                >
                  {i < step ? <Icon name="check" size="sm" /> : i + 1}
                </span>
                {label}
              </li>
            ))}
          </ol>
          <Card raised className="flex flex-col gap-3">
            <p className="text-caption font-semibold text-muted">{o.soFar}</p>
            <SoFar label={o.monthlyIncome} pence={incomePence} />
            <SoFar label={o.savings} pence={savingsPence} />
            <SoFar label={o.toSpend} pence={totals.poolPence} />
            <SoFar label={o.allocated} pence={totals.allocatedPence} />
          </Card>
        </aside>
      ) : null}

      <div className="flex flex-1 flex-col">
        <div className="mx-auto flex w-full max-w-phone flex-1 flex-col gap-6 px-4 pt-4 md:max-w-2xl md:flex-none md:px-8 md:pt-12 [&_:is(input,select,button)]:scroll-mb-32">
          {welcomed ? (
            <div className="flex items-center gap-3">
              <IconButton
                icon="chevron-left"
                label={i18n.m.common.back}
                onClick={() => (step > 0 ? go(step - 1) : setWelcomed(false))}
                disabled={saving}
              />
              <div className="flex flex-1 flex-col gap-2">
                <p className="text-caption text-muted">
                  {o.stepOf(step + 1, STEP_COUNT)}
                </p>
                <ProgressBar percent={((step + 1) / STEP_COUNT) * 100} state="normal" label={o.progress} />
              </div>
            </div>
          ) : null}

          {!welcomed ? (
            <Welcome language={language} onLanguage={chooseLanguage} currency={currency} onCurrency={chooseCurrency} />
          ) : step === 0 ? (
            <Income
              today={today}
              pay={pay}
              startDay={draft.startDay}
              onStartDay={(startDay) => update({ startDay })}
              incomeText={draft.incomeText}
              onIncome={(incomeText) => update({ incomeText })}
              incomeError={incomeError}
            />
          ) : step === 1 ? (
            <Spending
              incomePence={incomePence}
              savingsPence={savingsPence}
              savingsEntered={draft.savingsText.trim() !== ""}
              categories={draft.categories}
              tab={tab}
              onTab={setTab}
              onAdd={(name, kind, amountText) =>
                update({ categories: [...draft.categories, { id: nextId.current++, name, kind, amountText }] })
              }
              onAmount={(id, amountText) =>
                update({ categories: draft.categories.map((c) => (c.id === id ? { ...c, amountText } : c)) })
              }
              onRemove={(id) => update({ categories: draft.categories.filter((c) => c.id !== id) })}
            />
          ) : step === 2 ? (
            <Savings
              savingsText={draft.savingsText}
              onSavings={(savingsText) => update({ savingsText })}
              savingsError={savingsError}
              poolPence={totals.poolPence}
              overAllocatedPence={totals.overAllocatedPence}
              funds={draft.funds}
              onAddFund={() =>
                update({
                  funds: [
                    ...draft.funds,
                    { id: nextId.current++, name: "", amountText: "", alreadySaved: false, alreadyText: "" },
                  ],
                })
              }
              onFund={(id, patch: Partial<FundDraft>) =>
                update({ funds: draft.funds.map((f) => (f.id === id ? { ...f, ...patch } : f)) })
              }
              onRemoveFund={(id) => update({ funds: draft.funds.filter((f) => f.id !== id) })}
            />
          ) : (
            <Live input={input} today={today} pay={pay} />
          )}
        </div>

        <footer className="sticky bottom-0 mt-6 border-t border-border bg-bg pt-4 pb-safe md:static md:border-0 md:bg-transparent md:pb-12">
          <div className="mx-auto flex w-full max-w-phone flex-col gap-3 px-4 md:max-w-2xl md:items-end md:px-8">
            {stepError ? (
              <div className="md:self-stretch">
                <FormError>{stepError}</FormError>
              </div>
            ) : null}
            {!welcomed ? (
              <Button variant="primary" size="lg" fullWidth onClick={start} className="md:w-auto md:min-w-48">
                {o.startSettingUp}
              </Button>
            ) : last ? (
              <Button variant="primary" size="lg" fullWidth onClick={confirm} disabled={saving} className="md:w-auto">
                {saving ? i18n.m.common.saving : o.goToBudget}
              </Button>
            ) : (
              <Button variant="primary" size="lg" fullWidth onClick={next} className="md:w-auto md:min-w-48">
                {i18n.m.common.continue}
              </Button>
            )}
          </div>
        </footer>
      </div>
    </div>
  );
}

function SoFar({ label, pence }: { label: string; pence: number }) {
  return (
    <div className="flex items-center justify-between gap-3 text-body">
      <span className="text-muted">{label}</span>
      <Money pence={pence} />
    </div>
  );
}
