"use client";

import { useI18n } from "@/i18n/client";
import { Chip, type ChipTone } from "@/components/ds";
import { type IsoDate } from "@/lib/calc";
import type { FeedbackKind, FeedbackStatus } from "@/lib/data/feedback";

export type SentFeedback = { id: string; kind: FeedbackKind; firstLine: string; status: FeedbackStatus; sentOn: IsoDate };


/** triaged reads as "Seen": someone has looked at it and filed it. Only Done gets a colour. */
const TONE: Record<FeedbackStatus, ChipTone> = { new: "neutral", triaged: "neutral", done: "positive" };

/** "What you've sent": newest first (as given), each with its kind, first line, date and status. */
export function FeedbackList({ items }: { items: SentFeedback[] }) {
  const { m, fmt } = useI18n();
  if (items.length === 0) return <p className="text-label text-muted">{m.feedback.nothingSent}</p>;
  return (
    <ul className="flex flex-col">
      {items.map((item) => (
        <li key={item.id} className="flex items-start gap-3 border-b border-border py-3 first:pt-0 last:border-b-0 last:pb-0">
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-caption font-semibold text-muted">{m.feedback.kinds[item.kind]}</span>
            <span className="line-clamp-2 break-words text-row">{item.firstLine}</span>
            <span className="text-caption text-muted">{fmt.dayMonthYear(item.sentOn)}</span>
          </div>
          <Chip size="read" tone={TONE[item.status]}>
            {m.feedback.statuses[item.status]}
          </Chip>
        </li>
      ))}
    </ul>
  );
}
