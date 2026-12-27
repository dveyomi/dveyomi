"use client";

import { useFormStatus } from "react-dom";
import { Button, forgetAdded, forgetSeen } from "@/components/ds";
import { useI18n } from "@/i18n/client";
import { forgetFormFacts } from "@/lib/formFacts";
import { clearSetupDraft } from "@/lib/setupDraft";

/**
 * I1's Sign out: red words, submitting the sign-out form (works without JavaScript); pending while it runs.
 * It also forgets an unfinished setup, so the next person on this browser doesn't see those answers,
 * the amounts the app last showed (R147, R149), and the categories and trips kept for loading states (R111).
 */
export function SignOutButton() {
  const { pending } = useFormStatus();
  const { m } = useI18n();
  function forget() {
    clearSetupDraft();
    forgetSeen();
    forgetAdded();
    forgetFormFacts();
  }
  return (
    <Button type="submit" size="card" variant="dangerText" disabled={pending} aria-busy={pending} onClick={forget}>
      {pending ? m.prefs.signingOut : m.prefs.signOut}
    </Button>
  );
}
