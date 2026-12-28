"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { Button, Card, CardAmountRoom, FlagCircle, IconCircle, SegmentedControl, Skeleton, type CircleTone, type IconName } from "@/components/ds";
import { currencyIcon } from "@/components/ds/Icon";
import { useI18n } from "@/i18n/client";
import { flagFor } from "@/lib/calc";
import { formFacts } from "@/lib/formFacts";
import { planRows } from "@/lib/planRows";
import { categoryIcon, categorySeries, fundIcon, parseColour } from "./categoryIcon";
import { BLANK, FieldLoading, FromAddress, LoadingScreen, RowsLoading, SummaryLoading } from "./loadingParts";

/** The screens that move or share out the budget's money, while they load (R111). Every figure waits: none is guessed. */

const nothing = () => {};
const never = () => nothing;

/** The user's categories with the icon and colour the lists give them; null before the frame has loaded. */
function knownCategories() {
  const all = formFacts()?.categories;
  if (!all) return null;
  const tones = categorySeries(all.map((c) => ({ id: c.id, name: c.name, colour: c.colour ?? null })));
  return all.map((c) => ({ id: c.id, name: c.name, icon: categoryIcon({ icon: c.icon ?? null, kind: c.kind, name: c.name }), tone: tones.get(c.id) ?? (1 as const) }));
}

/** The user's saving funds, the same way. */
function knownFunds() {
  const funds = (formFacts()?.funds ?? []).filter((f) => f.kind !== "trip");
  const tones = categorySeries(funds.map((f) => ({ id: f.id, name: f.name, colour: f.colour ?? null })));
  return funds.map((f) => ({ id: f.id, name: f.name, icon: fundIcon({ icon: f.icon ?? null, name: f.name }), tone: tones.get(f.id) ?? (1 as const), saved: parseColour(f.colour ?? null) }));
}

type Row = { id: string; name: string; icon: IconName; tone: CircleTone };

/** D8's row: the icon and name, then the amount's field on the right. */
function PlanRow({ icon, tone, name }: Omit<Row, "id">) {
  return (
    <div className="flex min-h-row items-center gap-x-3 border-b border-border py-2 last:border-b-0">
      <IconCircle icon={icon} tone={tone} />
      <span className="min-w-0 flex-1 truncate text-row">{name}</span>
      <FieldLoading width="w-28" />
    </div>
  );
}

/** Edit budget (D8), or Next budget from the review. */
export function PlanLoading() {
  const { m, fmt } = useI18n();
  const e = m.editor;
  const categories = knownCategories();
  const extraRows = useSyncExternalStore(never, planRows, () => 0);
  return (
    <FromAddress
      draw={(_, query) => {
        const fromReview = query.get("from") === "review";
        return (
          <LoadingScreen kind="back" title={fromReview ? e.nextBudgetTitle : m.budget.editTitle} subtitle={BLANK} backHref={fromReview ? "/review" : "/budget"} room="min-h-dvh pb-6">
            <Card layout="flex flex-col gap-2.5">
              <span className="text-label text-muted">{e.spendingForBudget}</span>
              <span className="-mt-1">
                <CardAmountRoom />
              </span>
              <Skeleton shape="block" height="h-bar" radius="pill" />
              <span className="flex items-center justify-between text-label">
                {BLANK}
                <Skeleton shape="line" width="w-full" height="h-3" />
              </span>
            </Card>
            <h2 className="-mb-2 px-1 pt-1 text-label font-semibold text-muted">{e.whereFrom}</h2>
            <Card padding="list">
              <PlanRow icon={currencyIcon(fmt.currency)} tone={6} name={e.income} />
              <PlanRow icon="savings" tone="brand" name={e.savings} />
              <RowsLoading n={extraRows} />
            </Card>
            <Card padding="list">
              <h2 className="flex min-h-12 items-center text-heading font-semibold">{m.budget.categoriesHeading}</h2>
              {categories ? categories.map((c) => <PlanRow key={c.id} icon={c.icon} tone={c.tone} name={c.name} />) : <RowsLoading n={5} />}
            </Card>
            <div className="sticky bottom-0 mt-auto pt-6 pb-2">
              <Button size="bottom" variant="primary" disabled>
                {e.saveBudget}
              </Button>
            </div>
          </LoadingScreen>
        );
      }}
    />
  );
}

/** A row to share money with (D13, F6, D9d): its name over a full field with a note beside it. */
function ShareRow({ mark, name }: { mark: ReactNode; name?: string }) {
  return (
    <div className="flex flex-col gap-2.5 border-b border-border py-3">
      <span className="flex items-center gap-3 text-row font-medium">
        {mark}
        {name ?? <Skeleton shape="line" width="w-28" height="h-3.5" />}
      </span>
      <span className="flex items-center gap-2.5">
        <span className="min-w-0 flex-1">
          <FieldLoading />
        </span>
        <span className="flex w-label shrink-0 justify-end">
          <Skeleton shape="line" width="w-20" height="h-3" />
        </span>
      </span>
    </div>
  );
}

/** The button at the foot, whose words are an amount; `link` keeps the room of the text link under it. */
function BottomLoading({ link = false }: { link?: boolean }) {
  return (
    <div className="mt-auto flex flex-col gap-1">
      <Button size="bottom" variant="primary" disabled>
        {BLANK}
      </Button>
      {link ? <span className="min-h-icon-button" /> : null}
    </div>
  );
}

/** Cover the overspend (D13), or Move money into one category (D13o). */
export function CoverLoading() {
  const { m } = useI18n();
  const b = m.budget;
  return (
    <FromAddress
      draw={(_, query) => (
        <LoadingScreen kind="back" title={query.get("category") ? b.moveMoney : b.coverTitle} backHref="/budget" room="min-h-dvh pb-6">
          <SummaryLoading label={query.get("category") ? undefined : b.categoriesOverByTitle} />
          <Card padding="list">
            <h2 className="flex min-h-12 items-center text-heading font-semibold">{b.takeItFrom}</h2>
            {[0, 1, 2].map((i) => (
              <ShareRow key={i} mark={<Skeleton shape="circle" height="size-icon-circle" />} />
            ))}
          </Card>
          <BottomLoading link={!query.get("category")} />
        </LoadingScreen>
      )}
    />
  );
}

/** The card that splits an amount: its heading, by amount or percentage, then a row for each place. */
function SplitCard({ title, label, options, picked, children }: { title: string; label: string; options: [string, string]; /** "" while it isn't known which was used last. */ picked: "amount" | ""; children: ReactNode }) {
  return (
    <Card layout="flex flex-col gap-3">
      <h2 className="text-heading font-semibold">{title}</h2>
      <SegmentedControl
        label={label}
        size="card"
        value={picked as string}
        onChange={nothing}
        options={[
          { value: "amount", label: options[0] },
          { value: "percent", label: options[1] },
        ]}
      />
      <div>{children}</div>
    </Card>
  );
}

const fundRows = (toneOf: (f: ReturnType<typeof knownFunds>[number]) => CircleTone) => knownFunds().map((f) => <ShareRow key={f.id} mark={<IconCircle icon={f.icon} tone={toneOf(f)} />} name={f.name} />);

/** Move money into funds (F6). */
export function MoveLoading() {
  const { m } = useI18n();
  const sv = m.saving;
  const today = formFacts()?.today ?? "";
  const pots = (formFacts()?.trips ?? []).filter((t) => t.fundId && t.startDate > today);
  return (
    <LoadingScreen kind="back" title={sv.moveToFunds} backHref="/budget?tab=saving">
      <Card>
        <div className="flex flex-col gap-1">
          <h2 className="text-caption text-muted">{sv.waitingToBeMoved}</h2>
          <CardAmountRoom />
        </div>
      </Card>
      <SplitCard title={sv.splitAcross} label={sv.splitHow} options={[sv.byAmount, sv.byPercent]} picked="">
        {fundRows((f) => f.tone)}
        {pots.map((t) => (
          <ShareRow key={t.id} mark={<FlagCircle flag={t.flag ?? flagFor(t.name)} />} name={sv.tripPot(t.name)} />
        ))}
      </SplitCard>
      <BottomLoading />
    </LoadingScreen>
  );
}

/** The question card (R16) while its amount and answers load: known answers are real. */
export function QuestionLoading({ icon, label, question, choices, confirm }: { icon?: ReactNode; label?: string; question?: string; choices: (string | null)[]; confirm?: string }) {
  const { m } = useI18n();
  const words = label ?? <Skeleton shape="line" width="w-24" height="h-3" />;
  return (
    <Card layout="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        {icon}
        <div className="flex flex-col">
          <span className="flex items-center text-caption text-muted">
            {BLANK}
            {words}
          </span>
          <CardAmountRoom />
        </div>
      </div>
      <span className="flex flex-col text-caption">
        {[0, 1].map((i) => (
          <span key={i} className="flex items-center">
            {BLANK}
            <Skeleton shape="line" width={i ? "w-28" : "w-48"} height="h-3" />
          </span>
        ))}
      </span>
      <div className="mt-1 flex flex-col gap-3 border-t border-border pt-4">
        <h2 className="flex items-center text-heading font-semibold">
          {question ?? (
            <>
              {BLANK}
              <Skeleton shape="line" width="w-48" height="h-4" />
            </>
          )}
        </h2>
        {choices.map((choice, i) => (
          <span key={i} className="flex min-h-picker items-center rounded-field border border-border-control bg-card px-3.5 text-row font-medium">
            {choice ?? <Skeleton shape="line" width="w-28" height="h-3.5" />}
          </span>
        ))}
        <Button size="card" variant="primary" className="w-full" disabled>
          {confirm ?? BLANK}
        </Button>
        <Button size="card" variant="text" className="w-full" disabled>
          {confirm ? m.ds.decideLater : BLANK}
        </Button>
      </div>
    </Card>
  );
}

/** The budget review (D9). Whether it asks about money left over or overspent isn't known yet. */
export function ReviewLoading() {
  const { m } = useI18n();
  return (
    <LoadingScreen kind="back" title={m.review.screenTitle} subtitle={BLANK} backHref="/budget">
      <QuestionLoading choices={[null, null, null]} />
      <Card padding="list">
        <RowsLoading n={4} />
      </Card>
    </LoadingScreen>
  );
}

/** Split what's left (D9d). */
export function SplitLoading() {
  const { m } = useI18n();
  const r = m.review;
  return (
    <LoadingScreen kind="back" title={r.splitTitle} subtitle={BLANK} backHref="/review?choice=split" room="min-h-dvh pb-6">
      <SummaryLoading label={r.leftOverLabel} />
      <SplitCard title={r.splitAcross} label={r.splitHow} options={[r.byAmount, r.byPercent]} picked="amount">
        <ShareRow mark={<IconCircle icon="calendar" tone="brand" />} name={r.nextBudget} />
        {fundRows((f) => f.saved ?? 3)}
      </SplitCard>
      <BottomLoading />
    </LoadingScreen>
  );
}
