"use client";

import { useId, useState, useTransition } from "react";
import { BottomSheet, Button, Card, FormError, ListCard, PickerRow, ScreenHeader, TextArea, Toast } from "@/components/ds";
import { useI18n } from "@/i18n/client";
import { MESSAGE_MIN } from "@/lib/validation/feedback";
import { sendFeedbackAction } from "../feedback/actions";

const TOPICS = ["budget", "safe", "voice", "trips", "recurring"] as const;
type Topic = (typeof TOPICS)[number];

/** I5 · Help and feedback: five help topics (each a short answer in a sheet) and a box to send feedback. */
export function HelpScreen() {
  const { m } = useI18n();
  const p = m.prefs;
  const helpId = useId();
  const feedbackId = useId();
  const [topic, setTopic] = useState<Topic | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(0);
  const [sending, start] = useTransition();
  const send = () =>
    start(async () => {
      setError(null);
      const res = await sendFeedbackAction({ kind: "idea", message, includeDevice: false });
      if ("error" in res) {
        setError(res.error);
        return;
      }
      setMessage("");
      setSent((n) => n + 1);
    });
  return (
    <div className="flex flex-col gap-4">
      <ScreenHeader kind="back" title={p.help} backHref="/settings" />
      <ListCard labelledBy={helpId}>
        <div className="flex min-h-12 items-center">
          <h2 id={helpId} className="text-heading font-semibold">
            {p.helpHeading}
          </h2>
        </div>
        {TOPICS.map((t) => (
          <PickerRow key={t} look="grouped" label={p.helpTopics[t]} value="" onOpen={() => setTopic(t)} />
        ))}
      </ListCard>
      <Card layout="flex flex-col gap-3">
        <h2 id={feedbackId} className="text-heading font-semibold">
          {p.feedbackTitle}
        </h2>
        <TextArea label={p.feedbackTitle} labelledBy={feedbackId} size="short" value={message} onChange={setMessage} placeholder={p.feedbackPlaceholder} maxLength={2000} />
        <Button size="bottom" variant="primary" onClick={send} disabled={sending || message.trim().length < MESSAGE_MIN} aria-busy={sending}>
          {sending ? p.sending : p.send}
        </Button>
        <FormError>{error}</FormError>
      </Card>
      {topic ? (
        <BottomSheet title={p.helpTopics[topic]} open onClose={() => setTopic(null)} dismiss="done">
          <p className="text-row leading-normal text-muted">{p.helpBodies[topic]}</p>
        </BottomSheet>
      ) : null}
      {sent > 0 ? <Toast key={sent} message={p.feedbackSent} /> : null}
    </div>
  );
}
