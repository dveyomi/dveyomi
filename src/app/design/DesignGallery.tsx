"use client";

import type { ReactNode } from "react";
import { Card, Icon, iconNames } from "@/components/ds";
import { Calendar } from "@/components/Calendar";
import { periodStartingInMonth, monthlyOn } from "@/lib/calc";
import { DsGallery } from "./DsGallery";
import { DsGallery2 } from "./DsGallery2";

const colours = [
  ["--bg", "bg-bg"],
  ["--card", "bg-card"],
  ["--card-raised", "bg-card-raised"],
  ["--border", "bg-border"],
  ["--text", "bg-text"],
  ["--muted", "bg-muted"],
  ["--accent", "bg-accent"],
  ["--accent-ink", "bg-accent-ink"],
  ["--accent-fg", "bg-accent-fg"],
  ["--danger", "bg-danger"],
  ["--danger-fg", "bg-danger-fg"],
  ["--warning", "bg-warning"],
  ["--warning-fg", "bg-warning-fg"],
  ["--positive", "bg-positive"],
  ["--positive-fg", "bg-positive-fg"],
  ["--chart-1", "bg-chart-1"],
  ["--chart-2", "bg-chart-2"],
  ["--chart-3", "bg-chart-3"],
  ["--chart-4", "bg-chart-4"],
  ["--chart-5", "bg-chart-5"],
  ["--chart-other", "bg-chart-other"],
] as const;

const typeScale = [
  ["--text-display", "text-display font-semibold", "£4,301.78"],
  ["--text-title", "text-title font-semibold", "Safe to spend today"],
  ["--text-body", "text-body", "Groceries, 12 transactions"],
  ["--text-caption", "text-caption text-muted", "Updated 2 minutes ago"],
] as const;

const spacing = [
  ["--space-1", "w-1"],
  ["--space-2", "w-2"],
  ["--space-3", "w-3"],
  ["--space-4", "w-4"],
  ["--space-5", "w-5"],
  ["--space-6", "w-6"],
  ["--space-7", "w-7"],
  ["--space-8", "w-8"],
] as const;

const radii = [
  ["--radius-sm", "rounded-sm"],
  ["--radius-md", "rounded-md"],
  ["--radius-pill", "rounded-pill"],
] as const;

/** A sample month for the Calendar: every tile state, with today on the 18th. */
const calendarPeriod = periodStartingInMonth("2026-11", monthlyOn(1), []);
const calendarToday = "2026-11-18";
const calendarTotals = new Map<string, number>([
  ["2026-11-01", 9600],
  ["2026-11-02", 3800],
  ["2026-11-05", 6675],
  ["2026-11-06", 18200],
  ["2026-11-07", 4230],
  ["2026-11-10", 3500],
  ["2026-11-12", 4599],
  ["2026-11-14", 6190],
  ["2026-11-15", 2785],
  ["2026-11-18", 6500],
  ["2026-11-25", 120000],
]);
const calendarCounts = new Map([...calendarTotals.keys()].map((d, i) => [d, (i % 3) + 1]));

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 border-t border-border pt-8">
      <h2 className="text-title font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function Label({ children }: { children: ReactNode }) {
  return <span className="text-caption text-muted">{children}</span>;
}

/** `themeSwitch`: the Light / Dark / Match device control, so every component can be checked in both themes. */
export function DesignGallery({ themeSwitch }: { themeSwitch: ReactNode }) {

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-8 md:px-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-display font-semibold tracking-tight">Design system</h1>
        <p className="text-body text-muted">
          Every token and component. Change a value in src/design/tokens.css. Components live in
          src/components/ds, written from docs/design/design-system.md.
        </p>
        <div className="mt-2 flex max-w-phone flex-col gap-2">
          <Label>Theme (the same control as Settings)</Label>
          {themeSwitch}
        </div>
      </header>

      <Section title="Design system (src/components/ds)">
        <DsGallery />
        <DsGallery2 />
      </Section>

      <h2 className="text-title font-semibold text-muted">Tokens</h2>

      <Section title="Colour">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {colours.map(([token, swatch]) => (
            <div key={token} className="flex flex-col gap-2">
              <div className={`h-16 rounded-md border border-border ${swatch}`} />
              <Label>{token}</Label>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Type">
        {typeScale.map(([token, cls, sample]) => (
          <div key={token} className="flex flex-col gap-1">
            <span className={`tabular-nums ${cls}`}>{sample}</span>
            <Label>{token}</Label>
          </div>
        ))}
      </Section>

      <Section title="Spacing, radii, elevation">
        <div className="flex flex-wrap items-end gap-4">
          {spacing.map(([token, w]) => (
            <div key={token} className="flex flex-col items-center gap-2">
              <div className={`h-8 rounded-sm bg-accent ${w}`} />
              <Label>{token}</Label>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap gap-4">
          {radii.map(([token, r]) => (
            <div key={token} className="flex flex-col items-center gap-2">
              <div className={`size-16 border border-border bg-card-raised ${r}`} />
              <Label>{token}</Label>
            </div>
          ))}
          <div className="flex flex-col items-center gap-2">
            <div className="size-16 rounded-md bg-card shadow-sheet" />
            <Label>--shadow-sheet</Label>
          </div>
        </div>
      </Section>

      <Section title="Icon">
        <div className="flex flex-wrap gap-4">
          {iconNames.map((name) => (
            <div key={name} className="flex w-20 flex-col items-center gap-2 text-text">
              <Icon name={name} size="lg" />
              <Label>{name}</Label>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Calendar">
        <Label>
          The Expenses calendar: Monday-first day tiles with the day&apos;s total. Tile states: spent (lime tint), no
          spending, today (ring), future (muted date), a large total (short form on phones). Phone and desktop layouts
          follow the screen width, so resize the window to see both.
        </Label>
        <Card>
          <Calendar
            period={calendarPeriod}
            today={calendarToday}
            dayTotals={calendarTotals}
            dayCounts={calendarCounts}
            onSelect={() => {}}
          />
        </Card>
      </Section>
    </main>
  );
}
