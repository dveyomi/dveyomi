"use client";

import { useFormStatus } from "react-dom";
import { Button } from "@/components/ds";
import { useI18n } from "@/i18n/client";

/** I1's Sign out: red words, submitting the sign-out form (works without JavaScript); pending while it runs. */
export function SignOutButton() {
  const { pending } = useFormStatus();
  const { m } = useI18n();
  return (
    <Button type="submit" size="card" variant="dangerText" disabled={pending} aria-busy={pending}>
      {pending ? m.prefs.signingOut : m.prefs.signOut}
    </Button>
  );
}
