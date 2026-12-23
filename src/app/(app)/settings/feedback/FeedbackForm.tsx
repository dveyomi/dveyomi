"use client";

import { useI18n } from "@/i18n/client";
import { useRef, useState, useSyncExternalStore, useTransition, type FormEvent } from "react";
import { Button, Checkbox, FormError, SegmentedControl, TextArea } from "@/components/ds";
import { lastPage } from "@/lib/lastPage";
import { checkMessage, type DeviceDetails, type FeedbackKindInput } from "@/lib/validation/feedback";
import { sendFeedbackAction } from "./actions";


const noSubscribe = () => () => {};
const noPage = () => null;

/** This device's details, read when sending (never any financial data). */
function deviceDetails(from: string | null): DeviceDetails {
  const theme = document.documentElement.dataset.theme;
  return {
    from,
    viewport: window.matchMedia("(min-width: 768px)").matches ? "desktop" : "phone",
    browser: navigator.userAgent,
    theme: theme === "dark" || (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches) ? "dark" : "light",
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  };
}

/**
 * Report a bug or share an idea. A bug can include device details (on by
 * default), and the line under the box says exactly what they are. Sent,
 * the form gives way to a thank-you; "What you've sent" refreshes from the server. No board draws this
 * page (it is unlinked: I5 sends feedback from Help); built from ds pieces in Task 14.
 */
export function FeedbackForm({ initialKind, from: givenFrom }: { initialKind: FeedbackKindInput; from: string | null }) {
  const i18n = useI18n();
  const f = i18n.m.feedback;
  // The page to report: ?from= when given, else the last page outside Settings this tab
  // visited (none on the server, where there's no sessionStorage).
  const remembered = useSyncExternalStore(noSubscribe, lastPage, noPage);
  const from = givenFrom ?? remembered;
  const [kind, setKind] = useState<FeedbackKindInput>(initialKind);
  const [message, setMessage] = useState("");
  const [includeDevice, setIncludeDevice] = useState(true);
  const [messageError, setMessageError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [pending, startTransition] = useTransition();
  const thanksRef = useRef<HTMLHeadingElement>(null);
  // ds TextArea keeps its textarea to itself; the box around it finds it to give it focus.
  const messageBox = useRef<HTMLDivElement>(null);
  const focusMessage = () => messageBox.current?.querySelector("textarea")?.focus();
  const bug = kind === "bug";

  function submit(e: FormEvent) {
    e.preventDefault();
    const problem = checkMessage(message, i18n);
    setMessageError(problem);
    setError(null);
    if (problem) {
      focusMessage();
      return;
    }
    const input = bug && includeDevice ? { kind, message, includeDevice: true, device: deviceDetails(from) } : { kind, message, includeDevice: false };
    startTransition(async () => {
      const result = await sendFeedbackAction(input);
      if ("error" in result) {
        if (result.field === "message") {
          setMessageError(result.error);
          focusMessage();
        } else setError(result.error);
        return;
      }
      setSent(true);
      requestAnimationFrame(() => thanksRef.current?.focus());
    });
  }

  function again() {
    setMessage("");
    setMessageError(null);
    setError(null);
    setSent(false);
  }

  if (sent) {
    return (
      <div role="status" className="flex flex-col items-start gap-3">
        <h2 ref={thanksRef} tabIndex={-1} className="text-title font-semibold text-text outline-none">
          {f.thanks}
        </h2>
        <p className="text-body text-muted">{f.followIt}</p>
        <div className="flex flex-wrap gap-2 pt-2">
          <Button size="card" variant="primary" onClick={again}>
            {f.sendAnother}
          </Button>
          <Button size="card" variant="tonal" href="/settings">
            {f.backToSettings}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      <SegmentedControl size="card" label={f.type} options={[{ value: "bug" as const, label: f.kinds.bug }, { value: "idea" as const, label: f.kinds.idea }]} value={kind} onChange={setKind} />
      <div ref={messageBox} className="flex flex-col gap-1.5">
        <TextArea
          size="short"
          label={bug ? f.whatWentWrong : f.yourIdea}
          placeholder={bug ? f.bugPlaceholder : f.ideaPlaceholder}
          error={messageError ?? undefined}
          value={message}
          maxLength={2000}
          onChange={(value) => {
            setMessage(value);
            if (messageError) setMessageError(null);
          }}
        />
        <p className="text-caption text-muted">{f.messageHint}</p>
      </div>
      {bug ? (
        <div className="flex flex-col gap-1">
          <Checkbox label={f.includeDevice} checked={includeDevice} onChange={setIncludeDevice} />
          <p className="pl-9 text-caption text-muted">{f.deviceNote(from)}</p>
        </div>
      ) : null}
      {error ? <FormError>{error}</FormError> : null}
      <Button type="submit" size="bottom" variant="primary" disabled={pending}>
        {pending ? f.sending : bug ? f.sendReport : f.sendIdea}
      </Button>
    </form>
  );
}
