"use client";

import type { ReactNode } from "react";
import { useI18n } from "@/i18n/client";
import { Button } from "./Button";
import { focusRing } from "./focus";
import { Money } from "./Money";

type Choice = { id: string; label: string; tag?: "Default" | "Suggested" };

type Props = {
  label: string;
  amountPence: number;
  /** One line of context: "You spent £3,512.40 of £3,886.23". */
  context: string;
  question: string;
  /** A tag only when we recommend a choice; never on a question about what already happened (R18). */
  choices: Choice[];
  value: string;
  onChange: (id: string) => void;
  /** Says the action and the amount ("Carry over £373.83"), or "Confirm" for what already happened (R17). */
  primary: { label: string; onClick: () => void };
  onDecideLater?: () => void;
  /** Under the context: where the amount came from, one line each, named by `linesLabel` (R130, D9). */
  lines?: { label: string; pence: number }[];
  linesLabel?: string;
  /** An icon circle beside the label and amount (H4-8's cash). */
  icon?: ReactNode;
};

/**
 * DS3 Question card, for every "what now?" moment (R16): label + amount (34), one line of context, a
 * divider, the question (17/600), choice boxes (52, radius 12, Control border; picked = brand tint and a
 * 1.5 brand border), then the primary button and Decide later, both inside the card.
 */
export function QuestionCard({ label, amountPence, context, question, choices, value, onChange, primary, onDecideLater, lines = [], linesLabel, icon }: Props) {
  const { m, fmt } = useI18n();
  return (
    <section className="flex flex-col gap-3 rounded-lg bg-card p-4 shadow-card">
      {icon ? (
        <div className="flex items-center gap-3">
          {icon}
          <div className="flex flex-col">
            <span className="text-caption text-muted">{label}</span>
            <Money pence={amountPence} size="card" />
          </div>
        </div>
      ) : (
        <>
          <span className="text-caption text-muted">{label}</span>
          <span className="-mt-1.5">
            <Money pence={amountPence} size="card" />
          </span>
        </>
      )}
      <p className="text-caption text-muted">{context}</p>
      {lines.length > 0 ? (
        <ul aria-label={linesLabel} className="-mt-1 flex flex-col gap-1">
          {lines.map((line) => (
            <li key={line.label} className="flex justify-between gap-3 text-caption text-muted">
              <span>{line.label}</span>
              <span className="tabular-nums">{fmt.money(line.pence)}</span>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="mt-1 flex flex-col gap-3 border-t border-border pt-4">
        <h2 className="text-heading font-semibold">{question}</h2>
        <div role="radiogroup" aria-label={question} className="flex flex-col gap-3">
          {choices.map((choice) => {
            const picked = choice.id === value;
            return (
              <button
                key={choice.id}
                type="button"
                role="radio"
                aria-checked={picked}
                onClick={() => onChange(choice.id)}
                className={`flex min-h-picker items-center justify-between gap-2 rounded-field px-3.5 text-left text-row ${
                  picked ? "border-selected border-accent-selected bg-accent-tint font-semibold" : "border border-border-control bg-card font-medium"
                } ${focusRing}`}
              >
                <span className="min-w-0">{choice.label}</span>
                {choice.tag ? (
                  <span className={`shrink-0 text-caption font-medium ${picked || choice.tag === "Default" ? "text-accent-tint-ink" : "text-muted"}`}>{m.ds.tags[choice.tag]}</span>
                ) : null}
              </button>
            );
          })}
        </div>
        <Button size="card" variant="primary" onClick={primary.onClick} className="w-full">
          {primary.label}
        </Button>
        {onDecideLater ? (
          <Button size="card" variant="text" onClick={onDecideLater} className="w-full">
            {m.ds.decideLater}
          </Button>
        ) : null}
      </div>
    </section>
  );
}
