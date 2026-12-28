"use client";

import Link from "next/link";
import { Card, ScreenHeader, focusRing } from "@/components/ds";
import { useI18n } from "@/i18n/client";

/** I4 · Privacy: what Pocket keeps and what Claude reads and never sees, in three cards; the full policy after. */
export function PrivacySummary() {
  const { m } = useI18n();
  const p = m.prefs;
  const parts = [
    [p.keepTitle, p.keepBody],
    [p.claudeReadsTitle, p.claudeReadsBody],
    [p.claudeNeverTitle, p.claudeNeverBody],
  ] as const;
  return (
    <div className="flex flex-col gap-4">
      <ScreenHeader kind="back" title={p.privacy} backHref="/settings" />
      {parts.map(([title, body]) => (
        <Card key={title} layout="flex flex-col gap-2">
          <h2 className="text-heading font-semibold">{title}</h2>
          <p className="text-row leading-normal text-muted">{body}</p>
        </Card>
      ))}
      <Link href="/privacy" className={`inline-flex min-h-icon-button items-center self-start text-row font-semibold text-accent-fg ${focusRing}`}>
        {p.fullPolicy}
      </Link>
    </div>
  );
}
