"use client";

import { FundTripPrompt } from "./FundTripPrompt";
import { useI18n } from "@/i18n/client";
import type { Format } from "@/i18n/format";
import type { Messages } from "@/i18n/messages";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { FundMoveSheet, FundMovementSheet } from "@/components/FundForms";
import { MoveSavingsSheet } from "@/components/MoveSavingsSheet";
import {
  Button,
  Card,
  EmptyState,
  Icon,
  Money,
  PopoverMenu,
  seriesFill,
  seriesInk,
  seriesTint,
  type IconName,
  type Series,
} from "@/components/ui";
import { iconNames } from "@/components/ui/Icon";
import { focusRing } from "@/components/ui/focus";
import { type IsoDate, type YearMonth } from "@/lib/calc";
import { categorySeries, suggestIcon } from "./categoryIcon";
import type { FundView, SavingView, WaitingPrompt } from "@/lib/data/funds";

type SavingTabProps = { view: SavingView; today: IsoDate };

/** Which sheet is open, and for what. */
type Open =
  | { sheet: "move"; prompt: WaitingPrompt }
  | { sheet: "movement"; fundId: string; kind: "contribution" | "withdrawal" }
  | { sheet: "transfer"; fundId: string }
  | null;

/**
 * The Budget tab's Saving view (§5.4, §5.7): savings still waiting to be moved
 * this period (and any earlier period never confirmed), then every fund with
 * its balance, progress to target and history. Every figure comes from the
 * data layer (calc); the split difference while editing comes from calc too.
 */
export function SavingTab({ view, today }: SavingTabProps) {
  const { m, fmt } = useI18n();
  const sv = m.saving;
  const router = useRouter();
  const totalId = useId();
  const colours = categorySeries(
    view.funds.map((f) => ({ id: f.id, name: f.name, colour: f.colour })),
  );
  const [open, setOpen] = useState<Open>(null);
  const [status, setStatus] = useState("");
  const statusRef = useRef<HTMLParagraphElement>(null);
  // After a sheet closes on success its opener may be gone (a moved prompt): keep focus on the confirmation.
  useEffect(() => {
    if (status) statusRef.current?.focus();
  }, [status]);
  const fundById = new Map(view.funds.map((f) => [f.id, f]));

  function done(message: string) {
    setOpen(null);
    setStatus(message);
    router.refresh();
  }

  const current =
    open && "fundId" in open && open.fundId
      ? (fundById.get(open.fundId) ?? null)
      : null;

  return (
    <>
      <div role="status">
        {status ? (
          <p
            ref={statusRef}
            tabIndex={-1}
            className="mb-4 text-body font-semibold text-positive-fg outline-none"
          >
            {status}
          </p>
        ) : null}
      </div>
      <div className="flex flex-col gap-6">
        <section
          aria-labelledby={totalId}
          className="flex flex-col rounded-lg bg-card px-4 pt-3 pb-3.5"
        >
          <h2 id={totalId} className="text-caption text-muted">
            {sv.savedInFunds}
          </h2>
          <span className="text-total font-bold tracking-tight">
            <Money
              pence={view.funds.reduce((sum, f) => sum + f.balancePence, 0)}
            />
          </span>
          {view.waiting.map((p) => (
            <WaitingRow
              key={p.periodId}
              prompt={p}
              onMove={() => setOpen({ sheet: "move", prompt: p })}
            />
          ))}
        </section>

        <FundTripPrompt funds={view.funds} />

        <section
          aria-labelledby="funds-heading"
          className="flex flex-col gap-2"
        >
          <div className="flex items-center justify-between">
            <h2
              id="funds-heading"
              className="text-heading font-semibold text-text"
            >
              {sv.funds}
            </h2>
            <Link
              href="/budget/funds/new"
              className={`-mr-2.5 flex h-11 items-center rounded-pill px-2.5 text-row font-semibold text-accent-fg ${focusRing}`}
            >
              {sv.addFund}
            </Link>
          </div>
          {view.funds.length === 0 ? (
            <Card>
              <EmptyState
                icon="savings"
                title={sv.noFundsTitle}
                body={sv.noFundsBody}
              />
            </Card>
          ) : (
            <>
              {[
                {
                  key: "towards",
                  label: sv.savingTowards,
                  funds: view.funds.filter((f) => f.kind !== "trip"),
                },
                {
                  key: "trips",
                  label: sv.tripsGroup,
                  funds: view.funds.filter((f) => f.kind === "trip"),
                },
              ]
                .filter((g) => g.funds.length > 0)
                .map((g) => (
                  <section
                    key={g.key}
                    aria-labelledby={`${g.key}-heading`}
                    className="flex flex-col gap-2"
                  >
                    <h3
                      id={`${g.key}-heading`}
                      className="mx-1 flex justify-between text-micro font-semibold tracking-wide text-muted uppercase"
                    >
                      <span>{g.label}</span>
                      <span className="tabular-nums">
                        {fmt.moneyTrim(
                          g.funds.reduce((sum, f) => sum + f.balancePence, 0),
                        )}
                      </span>
                    </h3>
                    <ul
                      aria-label={g.label}
                      className="rounded-md bg-card [&>*+*]:border-t [&>*+*]:border-border"
                    >
                      {g.funds.map((f) => (
                        <li
                          key={f.id}
                          aria-label={f.name}
                          className="flex items-center gap-3 pr-1"
                        >
                          <FundRow fund={f} series={colours.get(f.id)} />
                          <PopoverMenu
                            label={sv.moreFor(f.name)}
                            title={f.name}
                            items={[
                              {
                                label: sv.addMoney,
                                icon: "plus",
                                onSelect: () =>
                                  setOpen({
                                    sheet: "movement",
                                    fundId: f.id,
                                    kind: "contribution",
                                  }),
                              },
                              ...(f.balancePence > 0
                                ? [
                                    {
                                      label: sv.withdraw,
                                      icon: "minus" as const,
                                      onSelect: () =>
                                        setOpen({
                                          sheet: "movement",
                                          fundId: f.id,
                                          kind: "withdrawal",
                                        }),
                                    },
                                  ]
                                : []),
                              ...(f.balancePence > 0 && view.funds.length > 1
                                ? [
                                    {
                                      label: sv.moveToAnother,
                                      icon: "repeat" as const,
                                      onSelect: () =>
                                        setOpen({
                                          sheet: "transfer",
                                          fundId: f.id,
                                        }),
                                    },
                                  ]
                                : []),
                              ...(f.kind === "trip"
                                ? []
                                : [
                                    {
                                      label: m.trips.turnIntoTrip,
                                      icon: "plane" as const,
                                      href: `/budget/funds/${f.id}/trip`,
                                    },
                                  ]),
                              {
                                label: sv.editShort,
                                icon: "edit",
                                href: `/budget/funds/${f.id}/edit`,
                              },
                            ]}
                          />
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
            </>
          )}
        </section>

        {open?.sheet === "move" ? (
          <MoveSavingsSheet
            prompt={open.prompt}
            funds={view.funds}
            onClose={() => setOpen(null)}
            onDone={() => done(sv.moved)}
          />
        ) : null}
        {open?.sheet === "movement" && current ? (
          <FundMovementSheet
            fund={current}
            kind={open.kind}
            today={today}
            onClose={() => setOpen(null)}
            onDone={done}
          />
        ) : null}
        {open?.sheet === "transfer" && current ? (
          <FundMoveSheet
            fund={current}
            others={view.funds.filter((f) => f.id !== current.id)}
            today={today}
            onClose={() => setOpen(null)}
            onDone={done}
          />
        ) : null}
      </div>
    </>
  );
}

/** This budget's savings still to move, inside the summary card. */
function WaitingRow({
  prompt,
  onMove,
}: {
  prompt: WaitingPrompt;
  onMove: () => void;
}) {
  const { m, fmt } = useI18n();
  return (
    <div className="mt-3 flex items-center justify-between gap-3 border-t border-border pt-3">
      <div className="flex min-w-0 flex-col">
        <span className="text-body font-semibold text-text">
          {m.saving.waiting(fmt.money(prompt.savingsPence))}
        </span>
        <span className="text-caption text-muted">
          {m.saving.savingsFor(fmt.periodRange(prompt.start, prompt.end))}
        </span>
      </div>
      <Button
        variant="primary"
        onClick={onMove}
        aria-label={m.saving.moveYourSavings}
      >
        {m.saving.move}
      </Button>
    </div>
  );
}

/** "62% of £2,000" (or "No target") on the left, "by July 2027" (or "No date") on the right. */
function targetParts(m: Messages, fmt: Format, f: FundView): [string, string] {
  const left =
    f.targetPence !== null && f.progressPercent !== null
      ? m.saving.target(f.progressPercent, fmt.moneyTrim(f.targetPence))
      : m.saving.noTarget;
  const right = f.targetDate
    ? m.saving.byMonth(fmt.monthYear(f.targetDate.slice(0, 7) as YearMonth))
    : f.targetPence !== null
      ? m.saving.noDate
      : "";
  return [left, right];
}

/** One fund in the Saving list, shaped like a spending category: tinted icon, name and amount, a bar, the target line. */
function FundRow({ fund, series }: { fund: FundView; series?: Series }) {
  const { fmt, m } = useI18n();
  const [left, right] = targetParts(m, fmt, fund);
  const icon = fundIcon(fund);
  const pct = Math.max(0, Math.min(100, fund.progressPercent ?? 0));
  return (
    <Link
      href={
        fund.tripId
          ? `/expenses/trips/${fund.tripId}`
          : `/budget/funds/${fund.id}`
      }
      className={`flex min-w-0 flex-1 items-center gap-3 rounded-md py-3 pl-3.5 text-text ${focusRing}`}
    >
      <span
        className={`flex size-10 shrink-0 items-center justify-center rounded-pill ${series ? `${seriesTint(series)} ${seriesInk(series)}` : "bg-card-raised text-muted"}`}
      >
        <Icon name={icon} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="flex items-baseline justify-between gap-2">
          <span className="truncate text-row font-semibold">{fund.name}</span>
          <span
            className={`shrink-0 text-row font-semibold tabular-nums ${fund.balancePence < 0 ? "text-danger-fg" : ""}`}
          >
            {fmt.money(fund.balancePence)}
          </span>
        </span>
        <span
          role="progressbar"
          aria-label={m.saving.progress(fund.name)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(pct)}
          className="h-1.5 overflow-hidden rounded-pill bg-track"
        >
          <span
            className={`block h-full rounded-pill ${series ? seriesFill(series) : "bg-accent"}`}
            style={{ width: `${pct}%` }}
          />
        </span>
        <span className="flex justify-between gap-2 text-caption text-muted tabular-nums">
          <span className="truncate">{left}</span>
          {right ? <span className="shrink-0">{right}</span> : null}
        </span>
      </span>
    </Link>
  );
}

/** A fund's icon: the one picked, else one from its name, else the savings pot. */
export function fundIcon(fund: {
  icon: string | null;
  name: string;
}): IconName {
  return (
    iconNames.find((n) => n === fund.icon) ??
    suggestIcon(fund.name) ??
    "savings"
  );
}
